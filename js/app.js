/**
 * BELAJARKU 5.0.1 — Main SPA Application Controller
 * Coordinates database initialization, 9-menu SPA routing, collapsible sidebar,
 * mobile drawer, theme switching, online/offline indicator, PWA, and notifications.
 */

import { initDB, prefs } from './db.js';
import { initNotificationScheduler, setNotificationNavigateHandler } from './notifications.js';
import { renderAboutPage } from './pages/about.js';
import { renderAchievementsPage } from './pages/achievements.js';
import { renderCalendarPage } from './pages/calendar.js';
import { renderDailyPage } from './pages/daily.js';
import { renderHomePage } from './pages/home.js';
import { renderMistakesPage } from './pages/mistakes.js';
import { renderProgressPage } from './pages/progress.js';
import { renderSettingsPage } from './pages/settings.js';
import { renderTryoutPage } from './pages/tryout.js';
import { initPwa } from './pwa.js';
import { showToast } from './ui.js';

const ROUTES = {
  beranda: {
    title: 'Beranda',
    subtitle: 'Pusat ringkasan persiapan UTBK kamu',
    render: renderHomePage
  },
  kalender: {
    title: 'Kalender Belajar',
    subtitle: 'Jadwal, indikator aktivitas harian, dan dokumentasi foto',
    render: renderCalendarPage
  },
  'belajar-harian': {
    title: 'Belajar Harian',
    subtitle: 'Catat sesi belajar, buku, soal, dan evaluasi harian',
    render: renderDailyPage
  },
  'bank-kesalahan': {
    title: 'Bank Kesalahan',
    subtitle: 'Evaluasi kesalahan soal dan peringkat kelemahan materi',
    render: renderMistakesPage
  },
  tryout: {
    title: 'Tryout',
    subtitle: 'Catat nilai Tryout UTBK & Tryout Mapel INTEN secara terpisah',
    render: renderTryoutPage
  },
  progress: {
    title: 'Progress Saya',
    subtitle: 'Grafik perkembangan nilai tryout dan distribusi waktu belajar',
    render: renderProgressPage
  },
  pencapaian: {
    title: 'Pencapaian',
    subtitle: 'Lencana konsistensi, milestone skor, dan pencapaian custom',
    render: renderAchievementsPage
  },
  pengaturan: {
    title: 'Pengaturan',
    subtitle: 'Profil target UTBK, mata pelajaran, notifikasi, PWA, dan backup',
    render: renderSettingsPage
  },
  tentang: {
    title: 'Tentang Belajarku',
    subtitle: 'BELAJARKU — UTBK Study Dashboard v5.0.0',
    render: renderAboutPage
  }
};

let currentPage = 'beranda';
let currentPageCleanup = null;

function resolveInitialPage() {
  const hash = (window.location.hash || '').replace(/^#/, '').trim();
  if (hash && ROUTES[hash]) return hash;
  const saved = prefs.getLastPage();
  return ROUTES[saved] ? saved : 'beranda';
}

function updateActiveNavUI(pageKey) {
  const route = ROUTES[pageKey] || ROUTES.beranda;

  document.querySelectorAll('.nav-item[data-page]').forEach((btn) => {
    const isActive = btn.dataset.page === pageKey;
    btn.classList.toggle('active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });

  const titleEl = document.getElementById('topbarPageTitle');
  const subtitleEl = document.getElementById('topbarPageSubtitle');
  if (titleEl) titleEl.textContent = route.title;
  if (subtitleEl) subtitleEl.textContent = route.subtitle;
  document.title = `${route.title} — BELAJARKU`;
}

function setMobileDrawerOpen(isOpen) {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('drawerOverlay');
  const menuBtn = document.getElementById('mobileMenuBtn');
  if (!sidebar || !overlay) return;

  sidebar.classList.toggle('open', isOpen);
  overlay.classList.toggle('active', isOpen);
  overlay.setAttribute('aria-hidden', String(!isOpen));
  if (menuBtn) menuBtn.setAttribute('aria-expanded', String(isOpen));
}

function updateNetworkStatus() {
  const badge = document.getElementById('networkStatusBadge');
  if (!badge) return;
  const isOnline = navigator.onLine;
  badge.classList.toggle('online', isOnline);
  badge.classList.toggle('offline', !isOnline);
  const textEl = badge.querySelector('.status-text');
  if (textEl) textEl.textContent = isOnline ? 'Online' : 'Offline';
  badge.title = isOnline
    ? 'Terhubung ke internet'
    : 'Mode Offline aktif — seluruh data lokal tetap dapat digunakan';
}

function animatePageContainer(container) {
  container.style.animation = 'none';
  // Force reflow so enter animation replays smoothly
  void container.offsetWidth;
  container.style.animation = '';
}

async function navigate(pageKey, updateHash = true) {
  const targetKey = ROUTES[pageKey] ? pageKey : 'beranda';
  currentPage = targetKey;
  prefs.setLastPage(targetKey);

  if (updateHash && window.location.hash !== `#${targetKey}`) {
    history.pushState(null, '', `#${targetKey}`);
  }

  setMobileDrawerOpen(false);
  updateActiveNavUI(targetKey);

  if (typeof currentPageCleanup === 'function') {
    try {
      currentPageCleanup();
    } catch {}
    currentPageCleanup = null;
  }

  const container = document.getElementById('pageContainer');
  if (!container) return;

  animatePageContainer(container);

  try {
    const cleanup = await ROUTES[targetKey].render(container, {
      navigate,
      onThemeChanged: () => {
        // Re-render current page if it contains theme-dependent charts/toggles
        if (['progress', 'tryout', 'bank-kesalahan', 'pengaturan'].includes(currentPage)) {
          navigate(currentPage, false);
        }
      },
      onAfterRestore: () => {
        navigate(currentPage, false);
      }
    });
    if (typeof cleanup === 'function') {
      currentPageCleanup = cleanup;
    }
    const mainEl = document.getElementById('mainContent');
    if (mainEl) mainEl.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'auto' });
  } catch (err) {
    console.error(`Error rendering page ${targetKey}:`, err);
    container.innerHTML = `
      <div class="card empty-state">
        <div class="empty-state-icon">⚠️</div>
        <h3>Gagal Memuat Halaman</h3>
        <p class="text-sm text-muted">Terjadi kesalahan saat menampilkan halaman ini.</p>
        <button type="button" class="btn btn-primary mt-sm" id="retryPageBtn">Muat Ulang Halaman</button>
      </div>
    `;
    container.querySelector('#retryPageBtn')?.addEventListener('click', () => navigate(targetKey, false));
  }
}

async function bootstrap() {
  // 1. Apply saved theme & sidebar collapsed state
  prefs.setTheme(prefs.getTheme());
  const sidebar = document.getElementById('sidebar');
  if (sidebar && prefs.isSidebarCollapsed()) {
    sidebar.classList.add('collapsed');
  }

  // 2. Bind navigation menu & brand link
  document.querySelectorAll('.nav-item[data-page], .brand-link[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const target = el.dataset.page || el.dataset.nav;
      navigate(target);
    });
  });

  // 3. Sidebar Collapse Toggle (Desktop)
  document.getElementById('sidebarCollapseBtn')?.addEventListener('click', () => {
    if (!sidebar) return;
    const collapsed = sidebar.classList.toggle('collapsed');
    prefs.setSidebarCollapsed(collapsed);
  });

  // 4. Mobile Drawer Controls
  document.getElementById('mobileMenuBtn')?.addEventListener('click', () => setMobileDrawerOpen(true));
  document.getElementById('closeDrawerBtn')?.addEventListener('click', () => setMobileDrawerOpen(false));
  document.getElementById('drawerOverlay')?.addEventListener('click', () => setMobileDrawerOpen(false));

  // 5. Global Topbar Theme Toggle
  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    const nextTheme = prefs.getTheme() === 'dark' ? 'light' : 'dark';
    prefs.setTheme(nextTheme);
    showToast(`Tema diubah ke ${nextTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}.`, 'info', 'Tema Tampilan');
    if (['progress', 'tryout', 'bank-kesalahan', 'pengaturan'].includes(currentPage)) {
      navigate(currentPage, false);
    }
  });

  // 6. Browser Back/Forward hash navigation
  window.addEventListener('hashchange', () => {
    const hashPage = (window.location.hash || '').replace(/^#/, '').trim();
    if (hashPage && ROUTES[hashPage] && hashPage !== currentPage) {
      navigate(hashPage, false);
    }
  });

  // 7. Network Online / Offline indicator
  updateNetworkStatus();
  window.addEventListener('online', () => {
    updateNetworkStatus();
    showToast('Koneksi internet kembali terhubung.', 'success', 'Online');
  });
  window.addEventListener('offline', () => {
    updateNetworkStatus();
    showToast('Kamu sedang offline. Semua fitur & data lokal tetap berjalan.', 'warning', 'Mode Offline');
  });

  // 8. Initialize IndexedDB, PWA, and Notification Scheduler
  try {
    await initDB();
  } catch (err) {
    console.error('Database initialization failed:', err);
    showToast(
      'Penyimpanan database lokal (IndexedDB) dibatasi pada browser ini.',
      'error',
      'Peringatan Penyimpanan'
    );
  }

  setNotificationNavigateHandler((page) => navigate(page));
  initNotificationScheduler();
  initPwa();

  // 9. Render initial page
  const initialPage = resolveInitialPage();
  await navigate(initialPage, false);
}

document.addEventListener('DOMContentLoaded', bootstrap);
