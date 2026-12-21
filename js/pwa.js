/**
 * BELAJARKU 5.0.0 — PWA Installation & Service Worker Manager
 * Handles Service Worker registration, beforeinstallprompt, iOS install modal,
 * and complete manual installation guide modal.
 */

import { closeModal, openModal, showToast } from './ui.js';

let deferredPrompt = null;
let swRegistration = null;
const pwaListeners = new Set();

export function onPwaStateChange(fn) {
  pwaListeners.add(fn);
  return () => pwaListeners.delete(fn);
}

function notifyPwaListeners() {
  const state = getPwaStatus();
  for (const fn of pwaListeners) {
    try {
      fn(state);
    } catch {}
  }
}

export function isRunningStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function isIosDevice() {
  const ua = window.navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function getPwaStatus() {
  return {
    isStandalone: isRunningStandalone(),
    isIos: isIosDevice(),
    canPromptInstall: Boolean(deferredPrompt),
    swActive: Boolean(swRegistration && swRegistration.active)
  };
}

export async function initPwa() {
  // Listen for native install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    updateTopbarInstallButton();
    notifyPwaListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    updateTopbarInstallButton();
    notifyPwaListeners();
    showToast('Belajarku berhasil dipasang di perangkat kamu!', 'success', 'Aplikasi Terpasang');
  });

  const topbarInstallBtn = document.getElementById('topbarInstallBtn');
  if (topbarInstallBtn) {
    topbarInstallBtn.addEventListener('click', () => triggerPwaInstall());
  }

  updateTopbarInstallButton();

  // Register Service Worker if supported
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    try {
      swRegistration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      notifyPwaListeners();
    } catch (err) {
      console.warn('Service Worker registration warning:', err);
    }
  }
}

export function updateTopbarInstallButton() {
  const btn = document.getElementById('topbarInstallBtn');
  if (!btn) return;
  if (isRunningStandalone()) {
    btn.classList.add('hidden');
    return;
  }
  if (deferredPrompt || isIosDevice()) {
    btn.classList.remove('hidden');
  } else {
    // Keep accessible on settings page even if native prompt hasn't fired yet
    btn.classList.add('hidden');
  }
}

export async function triggerPwaInstall() {
  if (isRunningStandalone()) {
    showToast('Belajarku sudah berjalan dalam mode aplikasi terpasang (standalone).', 'info');
    return;
  }

  if (deferredPrompt) {
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        showToast('Memasang Belajarku ke layar utama...', 'success');
      } else {
        showToast('Pemasangan dibatalkan. Kamu dapat menginstalnya kapan saja di Pengaturan.', 'info');
      }
      deferredPrompt = null;
      updateTopbarInstallButton();
      notifyPwaListeners();
      return;
    } catch (err) {
      console.error('Install prompt error:', err);
    }
  }

  if (isIosDevice()) {
    openIosInstallModal();
  } else {
    openInstallGuideModal();
  }
}

export function openIosInstallModal() {
  openModal({
    title: 'Install Belajarku di iOS',
    bodyHtml: `
      <div class="flex items-center gap-sm mb-md">
        <img src="./assets/icon-192.svg" alt="BELAJARKU" width="48" height="48" style="border-radius:12px;" />
        <div>
          <div class="font-bold">BELAJARKU — UTBK Study Dashboard</div>
          <div class="text-xs text-muted">Ikuti langkah berikut di Safari iPhone / iPad</div>
        </div>
      </div>
      <ol style="padding-left:20px;margin:0;display:flex;flex-direction:column;gap:10px;font-size:0.94rem;">
        <li>Buka website menggunakan <strong>Safari</strong>.</li>
        <li>Ketuk tombol <strong>Share</strong> (ikon kotak dengan panah ke atas).</li>
        <li>Gulir ke bawah pada menu opsi.</li>
        <li>Pilih <strong>Add to Home Screen</strong> (Tambahkan ke Layar Utama).</li>
        <li>Ketuk <strong>Add / Tambah</strong> untuk menambahkan aplikasi ke layar utama.</li>
      </ol>
    `,
    footerHtml: `
      <button type="button" class="btn btn-primary" id="iosGuideCloseBtn">Tutup</button>
    `,
    onMount: (root) => {
      root.querySelector('#iosGuideCloseBtn').addEventListener('click', closeModal);
    }
  });
}

export function openInstallGuideModal() {
  openModal({
    title: 'Panduan Install Belajarku',
    size: 'lg',
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:16px;">
        <div class="list-card">
          <h4 style="margin:0 0 8px;">📱 Android (Chrome)</h4>
          <ol style="margin:0;padding-left:20px;font-size:0.9rem;display:flex;flex-direction:column;gap:4px;">
            <li>Tekan tombol <strong>Install Belajarku</strong>.</li>
            <li>Jika dialog belum muncul, buka menu titik tiga (⋮) di pojok kanan atas Chrome.</li>
            <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke Layar Utama</strong>.</li>
            <li>Ikon Belajarku akan muncul di layar utama HP kamu.</li>
          </ol>
        </div>

        <div class="list-card">
          <h4 style="margin:0 0 8px;">💻 Laptop / PC (Chrome / Edge)</h4>
          <ol style="margin:0;padding-left:20px;font-size:0.9rem;display:flex;flex-direction:column;gap:4px;">
            <li>Buka website menggunakan <strong>Chrome</strong> atau <strong>Microsoft Edge</strong>.</li>
            <li>Klik ikon <strong>Instal Aplikasi</strong> pada bilah alamat (address bar).</li>
            <li>Atau buka menu browser (⋮ / ⋯) → Aplikasi.</li>
            <li>Pilih <strong>Instal Belajarku</strong>.</li>
          </ol>
        </div>

        <div class="list-card">
          <h4 style="margin:0 0 8px;">🍎 iOS (iPhone / iPad Safari)</h4>
          <ol style="margin:0;padding-left:20px;font-size:0.9rem;display:flex;flex-direction:column;gap:4px;">
            <li>Buka website menggunakan <strong>Safari</strong>.</li>
            <li>Ketuk tombol <strong>Share</strong>.</li>
            <li>Gulir ke bawah dan pilih <strong>Add to Home Screen</strong>.</li>
            <li>Tambahkan aplikasi ke layar utama.</li>
          </ol>
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-primary" id="installGuideOkBtn">Mengerti</button>
    `,
    onMount: (root) => {
      root.querySelector('#installGuideOkBtn').addEventListener('click', closeModal);
    }
  });
}
