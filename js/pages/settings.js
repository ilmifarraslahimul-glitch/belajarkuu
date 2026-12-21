/**
 * BELAJARKU 5.0.0 — Halaman Pengaturan
 * Complete configuration hub: Profile & Targets, Subjects CRUD, Custom Achievements CRUD,
 * Light/Dark Theme, Smart Reminders & Notifications, PWA Install, and JSON Backup/Restore.
 */

import { exportDataToJson, handleImportJsonFile } from '../backup.js';
import {
  deleteCustomAchievement,
  deleteSubjectSafe,
  getCustomAchievements,
  getProfile,
  getReminderSettings,
  getSubjects,
  prefs,
  saveProfile,
  saveReminderSettings,
  saveSubject
} from '../db.js';
import {
  getNotificationPermissionInfo,
  requestNotificationPermission,
  startDelayedNotificationTest,
  testNotificationNow
} from '../notifications.js';
import {
  getPwaStatus,
  openInstallGuideModal,
  openIosInstallModal,
  triggerPwaInstall
} from '../pwa.js';
import {
  closeModal,
  confirmDialog,
  escapeHtml,
  openModal,
  readSingleLogoDataUrl,
  showToast
} from '../ui.js';
import { openCustomAchievementModal } from './achievements.js';

const SUBJECT_EMOJIS = ['📚', '🔬', '📐', '🏛️', '🧠', '✍️', '🔢', '🇮🇩', '🇬🇧', '⚡', '🧪', '🧬', '💻', '🌍'];

const UNIVERSITY_PRESETS = [
  { name: 'Universitas Indonesia', short: 'UI', color: '#eab308' },
  { name: 'Institut Teknologi Bandung', short: 'ITB', color: '#2563eb' },
  { name: 'Universitas Gadjah Mada', short: 'UGM', color: '#0284c7' },
  { name: 'Institut Pertanian Bogor', short: 'IPB', color: '#16a34a' },
  { name: 'Institut Teknologi Sepuluh Nopember', short: 'ITS', color: '#1d4ed8' },
  { name: 'Universitas Airlangga', short: 'UNAIR', color: '#ca8a04' },
  { name: 'Universitas Padjadjaran', short: 'UNPAD', color: '#dc2626' },
  { name: 'Universitas Diponegoro', short: 'UNDIP', color: '#2563eb' },
  { name: 'Universitas Brawijaya', short: 'UB', color: '#1e40af' }
];

const DAYS_ORDERED = [
  { idx: 1, label: 'Senin' },
  { idx: 2, label: 'Selasa' },
  { idx: 3, label: 'Rabu' },
  { idx: 4, label: 'Kamis' },
  { idx: 5, label: 'Jumat' },
  { idx: 6, label: 'Sabtu' },
  { idx: 0, label: 'Minggu' }
];

function createPresetLogoDataUrl(short, color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="24" fill="${color}"/><circle cx="60" cy="60" r="46" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="3"/><text x="60" y="70" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="32" fill="#ffffff">${short}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

let delayedTestTimer = null;

export async function renderSettingsPage(container, { onThemeChanged, onAfterRestore } = {}) {
  if (delayedTestTimer) {
    clearInterval(delayedTestTimer);
    delayedTestTimer = null;
  }

  const [profile, subjects, customAchievements, reminder] = await Promise.all([
    getProfile(),
    getSubjects(false),
    getCustomAchievements(),
    getReminderSettings()
  ]);

  let draftLogo = profile.univLogo || '';
  let draftTimes = [...(reminder.times || [])];
  let draftDays = [...(reminder.days || [])];

  const currentTheme = prefs.getTheme();
  const permInfo = getNotificationPermissionInfo();
  const pwaStatus = getPwaStatus();

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h2 class="page-title">Pengaturan</h2>
        <p class="page-desc">Kelola profil target UTBK, mata pelajaran, pencapaian custom, tema, pengingat, PWA, dan backup data.</p>
      </div>
    </div>

    <!-- 1. Profil & Target Belajar -->
    <section class="card mb-md" aria-label="Profil dan Target Belajar">
      <div class="card-header">
        <div>
          <h3 class="card-title">🎓 Profil & Target Belajar</h3>
          <p class="card-subtitle">Data profil otomatis ditampilkan di halaman Beranda dan Progress Saya.</p>
        </div>
      </div>

      <form id="settingsProfileForm" class="form-grid">
        <div class="form-group">
          <label class="form-label" for="profName">Nama Kamu</label>
          <input type="text" id="profName" class="form-input" placeholder="Contoh: Siswa Ambis" value="${escapeHtml(profile.name || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="profUniv">Universitas Impian</label>
          <input type="text" id="profUniv" class="form-input" placeholder="Contoh: Universitas Gadjah Mada" value="${escapeHtml(profile.university || '')}" list="univSuggestionsList" />
          <datalist id="univSuggestionsList">
            ${UNIVERSITY_PRESETS.map((u) => `<option value="${escapeHtml(u.name)}"></option>`).join('')}
          </datalist>
        </div>

        <div class="form-group">
          <label class="form-label" for="profMajor">Jurusan Impian</label>
          <input type="text" id="profMajor" class="form-input" placeholder="Contoh: Manajemen / Teknik Informatika" value="${escapeHtml(profile.major || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="profTargetScore">Target Skor UTBK</label>
          <input type="number" min="0" max="1000" step="1" id="profTargetScore" class="form-input" placeholder="Contoh: 750" value="${profile.targetScore || 0}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="profUtbkDate">Tanggal Target UTBK (Countdown Beranda)</label>
          <input type="date" id="profUtbkDate" class="form-input" value="${escapeHtml(profile.utbkDate || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="profLogoInput">Logo Universitas Target</label>
          <div class="flex items-center gap-sm flex-wrap">
            <div class="univ-logo-box" id="profLogoPreviewBox" style="width:54px;height:54px;border-radius:12px;background:var(--primary-soft);border-color:var(--border-strong);font-size:1.4rem;">
              ${draftLogo ? `<img src="${escapeHtml(draftLogo)}" alt="Logo PTN" />` : '🎓'}
            </div>
            <div style="flex:1;min-width:190px;">
              <input type="file" id="profLogoInput" accept=".jpg,.jpeg,.png,.webp,.svg,image/*" />
              <div class="btn-group mt-sm">
                <button type="button" class="btn btn-sm btn-outline" id="profPresetLogoBtn">Buat Emblem PTN</button>
                <button type="button" class="btn btn-sm btn-soft-danger ${draftLogo ? '' : 'hidden'}" id="profRemoveLogoBtn">Hapus Logo</button>
              </div>
            </div>
          </div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="profMotivation">Kata Motivasi Diri</label>
          <textarea id="profMotivation" class="form-textarea" style="min-height:74px;" placeholder="Tuliskan kalimat penyemangat yang akan muncul di Beranda setiap hari...">${escapeHtml(profile.motivation || '')}</textarea>
        </div>

        <div class="form-group full-width">
          <button type="submit" class="btn btn-primary btn-lg">💾 Simpan Pengaturan Profil</button>
        </div>
      </form>
    </section>

    <!-- 2. Tema Tampilan -->
    <section class="card mb-md" aria-label="Tema Tampilan">
      <div class="card-header">
        <div>
          <h3 class="card-title">🎨 Tema Tampilan</h3>
          <p class="card-subtitle">Pilih tampilan terang atau gelap yang paling nyaman untuk mata kamu.</p>
        </div>
        <div class="mode-switcher">
          <button type="button" class="mode-tab ${currentTheme === 'light' ? 'active' : ''}" id="setThemeLightBtn">☀️ Light Mode</button>
          <button type="button" class="mode-tab ${currentTheme === 'dark' ? 'active' : ''}" id="setThemeDarkBtn">🌙 Dark Mode</button>
        </div>
      </div>
    </section>

    <!-- 3. Kelola Mata Pelajaran -->
    <section class="card mb-md" aria-label="Kelola Mata Pelajaran">
      <div class="card-header">
        <div>
          <h3 class="card-title">📚 Kelola Mata Pelajaran</h3>
          <p class="card-subtitle">Kelola daftar mata pelajaran untuk form belajar, kalender, dan bank soal.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="addSubjectBtn">+ Tambah Mata Pelajaran</button>
      </div>

      <div class="grid-3" style="gap:10px;" id="subjectsManageGrid">
        ${subjects
          .map(
            (sub) => `
            <div class="list-card flex-between" style="padding:11px 14px;">
              <div class="flex items-center gap-sm" style="min-width:0;">
                <span style="font-size:1.3rem;">${escapeHtml(sub.icon)}</span>
                <span class="font-bold text-sm" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(sub.name)}</span>
              </div>
              <div class="btn-group" style="flex-shrink:0;">
                <button type="button" class="btn btn-sm btn-outline" data-edit-sub="${sub.id}">Edit</button>
                <button type="button" class="btn btn-sm btn-soft-danger" data-del-sub="${sub.id}">Hapus</button>
              </div>
            </div>
          `
          )
          .join('')}
      </div>
    </section>

    <!-- 4. Kelola Pencapaian Custom -->
    <section class="card mb-md" aria-label="Kelola Pencapaian Custom">
      <div class="card-header">
        <div>
          <h3 class="card-title">🏅 Kelola Pencapaian Custom</h3>
          <p class="card-subtitle">Buat target pencapaian pribadimu sendiri (tersinkronisasi ke halaman Pencapaian).</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="settingsAddCustomAchBtn">+ Tambah Pencapaian Custom</button>
      </div>

      ${
        customAchievements.length === 0
          ? `<div class="empty-state" style="padding:20px;"><p style="margin:0;">Belum ada pencapaian custom yang dibuat.</p></div>`
          : `
          <div class="grid-2" style="gap:10px;">
            ${customAchievements
              .map(
                (ca) => `
                <div class="list-card flex-between">
                  <div class="flex items-center gap-sm">
                    <span style="font-size:1.6rem;">${escapeHtml(ca.icon || '🏅')}</span>
                    <div>
                      <div class="font-bold text-sm">${escapeHtml(ca.name)}</div>
                      <div class="text-xs text-muted">Target: ${ca.targetValue} (${escapeHtml(ca.type)})</div>
                    </div>
                  </div>
                  <div class="btn-group">
                    <button type="button" class="btn btn-sm btn-outline" data-set-edit-cach="${ca.id}">Edit</button>
                    <button type="button" class="btn btn-sm btn-soft-danger" data-set-del-cach="${ca.id}">Hapus</button>
                  </div>
                </div>
              `
              )
              .join('')}
          </div>
        `
      }
    </section>

    <!-- 5. Pengingat dan Notifikasi -->
    <section class="card mb-md" aria-label="Pengingat dan Notifikasi">
      <div class="card-header">
        <div>
          <h3 class="card-title">🔔 Pengingat dan Notifikasi</h3>
          <p class="card-subtitle">Notifikasi sistem mengambang seperti WhatsApp di HP agar tidak lupa mencatat progres belajar harian.</p>
        </div>
        <span class="badge ${permInfo.badgeClass}" id="notifPermBadge">Status: ${escapeHtml(permInfo.label)}</span>
      </div>

      <div class="list-card mb-md">
        <p class="text-sm text-secondary" style="margin:0 0 10px;" id="notifPermDetail">${escapeHtml(permInfo.detail)}</p>
        <div class="btn-group">
          <button type="button" class="btn btn-primary btn-sm" id="reqNotifPermBtn">🔓 Aktifkan Izin Notifikasi</button>
          <button type="button" class="btn btn-soft-primary btn-sm" id="testNotifNowBtn">🔔 Tes Notifikasi Sekarang</button>
          <button type="button" class="btn btn-outline btn-sm" id="testNotif5sBtn">⏱️ Tes 5 Detik (Bisa Minimize)</button>
        </div>
      </div>

      <form id="reminderSettingsForm" class="form-grid">
        <div class="form-group full-width">
          <label class="form-label">Jam Pengingat Belajar</label>
          <div class="btn-group mb-sm">
            ${['07:00', '13:00', '17:00', '19:30', '21:00']
              .map(
                (t) =>
                  `<button type="button" class="btn btn-sm btn-outline quick-time-btn" data-quick-time="${t}">+ ${t} (${t === '07:00' ? 'Pagi' : t === '13:00' ? 'Siang' : t === '17:00' ? 'Sore' : 'Malam'})</button>`
              )
              .join('')}
          </div>
          <div class="flex gap-sm flex-wrap items-center">
            <input type="time" id="customTimeInput" class="form-input" style="width:auto;min-width:140px;" value="20:00" />
            <button type="button" class="btn btn-secondary btn-sm" id="addCustomTimeBtn">+ Tambah Jam Kustom</button>
          </div>
          <div id="activeTimesList" class="flex flex-wrap gap-xs mt-sm"></div>
        </div>

        <div class="form-group full-width">
          <label class="form-label">Hari Pengingat</label>
          <div class="btn-group mb-sm">
            <button type="button" class="btn btn-sm btn-outline" id="daysAllBtn">Setiap Hari</button>
            <button type="button" class="btn btn-sm btn-outline" id="daysWorkBtn">Hari Kerja (Senin–Jumat)</button>
            <button type="button" class="btn btn-sm btn-outline" id="daysWeekendBtn">Akhir Pekan</button>
          </div>
          <div class="flex flex-wrap gap-md" id="daysCheckboxGroup">
            ${DAYS_ORDERED.map(
              (d) => `
              <label class="checkbox-row">
                <input type="checkbox" class="day-check" value="${d.idx}" ${draftDays.includes(d.idx) ? 'checked' : ''} />
                <span>${d.label}</span>
              </label>
            `
            ).join('')}
          </div>
        </div>

        <div class="form-group full-width">
          <label class="checkbox-row">
            <input type="checkbox" id="remSmartMode" ${reminder.smartMode ? 'checked' : ''} />
            <span>Hanya ingatkan jika belum mengisi progres belajar hari ini (Fitur Cerdas).</span>
          </label>
          <label class="checkbox-row mt-sm">
            <input type="checkbox" id="remSoundVibrate" ${reminder.soundVibrate ? 'checked' : ''} />
            <span>Bunyikan nada pengingat & getar saat notifikasi muncul.</span>
          </label>
        </div>

        <div class="form-group full-width">
          <p class="input-hint" style="margin:0;">
            Catatan jujur teknologi browser: Pengingat berjalan melalui Notification API & Service Worker selama aplikasi/browser aktif atau berada di latar belakang. Jika browser ditutup total tanpa layanan Push Server eksternal, timer lokal tidak dapat berjalan — namun notifikasi mengambang dalam aplikasi tetap aktif saat website dibuka.
          </p>
        </div>

        <div class="form-group full-width">
          <button type="submit" class="btn btn-primary">💾 Simpan Pengaturan Notifikasi</button>
        </div>
      </form>
    </section>

    <!-- 6. Pemasangan Aplikasi (PWA) -->
    <section class="card mb-md" aria-label="Pemasangan Aplikasi PWA">
      <div class="card-header">
        <div>
          <h3 class="card-title">📲 Pemasangan Aplikasi (PWA)</h3>
          <p class="card-subtitle">Pasang Belajarku di HP atau laptop Anda untuk pengalaman aplikasi penuh tanpa address bar browser dan performa offline cepat.</p>
        </div>
        <span class="badge ${pwaStatus.isStandalone ? 'badge-success' : 'badge-info'}">
          ${pwaStatus.isStandalone ? '✓ Mode Terpasang' : 'Browser Mode'}
        </span>
      </div>

      <div class="grid-3 mb-md">
        <div class="list-card">
          <div class="font-bold">⚡ Akses Cepat & Offline</div>
          <p class="text-xs text-muted" style="margin:6px 0 0;">Tetap jalan tanpa kuota internet untuk fitur dan data yang sudah tersimpan serta sumber daya yang telah dicache.</p>
        </div>
        <div class="list-card">
          <div class="font-bold">📱 Layar Penuh</div>
          <p class="text-xs text-muted" style="margin:6px 0 0;">Mode standalone tanpa tab browser sehingga belajar terasa lebih fokus seperti aplikasi native.</p>
        </div>
        <div class="list-card">
          <div class="font-bold">🎓 Logo Otomatis</div>
          <p class="text-xs text-muted" style="margin:6px 0 0;">Ikon Belajarku resmi (192×192 & 512×512) langsung terpasang di homescreen perangkatmu.</p>
        </div>
      </div>

      <div class="btn-group">
        <button type="button" class="btn btn-primary" id="pwaInstallBtn">⬇️ Install Belajarku</button>
        <button type="button" class="btn btn-outline" id="pwaGuideBtn">📖 Panduan Install Belajarku</button>
        <button type="button" class="btn btn-outline" id="pwaIosBtn">🍎 Panduan iOS</button>
      </div>
    </section>

    <!-- 7. Backup & Sinkronisasi Data -->
    <section class="card" aria-label="Backup dan Sinkronisasi Data">
      <div class="card-header">
        <div>
          <h3 class="card-title">💾 Backup & Sinkronisasi Data</h3>
          <p class="card-subtitle">Simpan backup seluruh data belajar kamu ke file JSON atau pulihkan data dari file sebelumnya.</p>
        </div>
      </div>

      <div class="btn-group">
        <button type="button" class="btn btn-primary" id="exportJsonBtn">📤 Export Data JSON</button>
        <button type="button" class="btn btn-secondary" id="importJsonTriggerBtn">📥 Import Data JSON</button>
        <input type="file" id="importJsonFileInput" accept=".json,application/json" class="hidden" />
      </div>
      <p class="input-hint mt-sm">
        File backup mencakup profil, pengaturan, mata pelajaran, log belajar, aktivitas kalender, dokumentasi foto, bank kesalahan, riwayat tryout UTBK & INTEN, pencapaian, serta tema.
      </p>
    </section>
  `;

  /* ========================================================================
     1. Profile Handlers
     ======================================================================== */
  const logoPreviewBox = container.querySelector('#profLogoPreviewBox');
  const removeLogoBtn = container.querySelector('#profRemoveLogoBtn');

  const updateLogoPreview = () => {
    logoPreviewBox.innerHTML = draftLogo
      ? `<img src="${escapeHtml(draftLogo)}" alt="Logo Universitas" />`
      : '🎓';
    removeLogoBtn.classList.toggle('hidden', !draftLogo);
  };

  container.querySelector('#profLogoInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readSingleLogoDataUrl(file);
    if (dataUrl) {
      draftLogo = dataUrl;
      updateLogoPreview();
    }
    e.target.value = '';
  });

  removeLogoBtn.addEventListener('click', () => {
    draftLogo = '';
    updateLogoPreview();
  });

  container.querySelector('#profPresetLogoBtn').addEventListener('click', () => {
    const univVal = container.querySelector('#profUniv').value.trim();
    const matched = UNIVERSITY_PRESETS.find((u) => u.name.toLowerCase() === univVal.toLowerCase());
    if (matched) {
      draftLogo = createPresetLogoDataUrl(matched.short, matched.color);
      updateLogoPreview();
      showToast(`Emblem ${matched.short} diterapkan!`, 'success');
      return;
    }
    if (univVal) {
      const initials = univVal
        .split(/\s+/)
        .filter((w) => w.length > 1)
        .map((w) => w[0].toUpperCase())
        .slice(0, 3)
        .join('') || 'PTN';
      draftLogo = createPresetLogoDataUrl(initials, '#4f46e5');
      updateLogoPreview();
      showToast(`Emblem "${initials}" dibuat dari nama universitas.`, 'success');
    } else {
      showToast('Isi nama Universitas Impian terlebih dahulu atau unggah logo langsung.', 'info');
    }
  });

  container.querySelector('#settingsProfileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = container.querySelector('#profName').value.trim();
    const university = container.querySelector('#profUniv').value.trim();
    const major = container.querySelector('#profMajor').value.trim();
    const targetRaw = container.querySelector('#profTargetScore').value;
    const utbkDate = container.querySelector('#profUtbkDate').value;
    const motivation = container.querySelector('#profMotivation').value.trim();

    const targetScore = Number(targetRaw);
    if (targetRaw !== '' && (Number.isNaN(targetScore) || targetScore < 0 || targetScore > 1000)) {
      showToast('Target skor UTBK harus berupa angka valid antara 0 – 1000.', 'warning', 'Validasi Formulir');
      return;
    }

    const confirmed = await confirmDialog({
      title: 'Konfirmasi Perubahan',
      message: 'Yakin ingin menyimpan perubahan profil ini?',
      confirmText: 'Ya, Simpan',
      cancelText: 'Batal'
    });
    if (!confirmed) return;

    try {
      await saveProfile({
        name,
        university,
        major,
        targetScore: Math.round(targetScore || 0),
        utbkDate,
        motivation,
        univLogo: draftLogo
      });
      showToast('Pengaturan profil dan target belajar berhasil disimpan!', 'success');
    } catch {
      showToast('Gagal menyimpan profil.', 'error');
    }
  });

  /* ========================================================================
     2. Theme Handlers
     ======================================================================== */
  const applyTheme = (theme) => {
    prefs.setTheme(theme);
    if (typeof onThemeChanged === 'function') onThemeChanged(theme);
    renderSettingsPage(container, { onThemeChanged, onAfterRestore });
  };
  container.querySelector('#setThemeLightBtn').addEventListener('click', () => applyTheme('light'));
  container.querySelector('#setThemeDarkBtn').addEventListener('click', () => applyTheme('dark'));

  /* ========================================================================
     3. Subjects CRUD
     ======================================================================== */
  container.querySelector('#addSubjectBtn').addEventListener('click', () => {
    openSubjectModal(null, () => renderSettingsPage(container, { onThemeChanged, onAfterRestore }));
  });

  container.querySelectorAll('[data-edit-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sub = subjects.find((s) => s.id === btn.dataset.editSub);
      if (sub) {
        openSubjectModal(sub, () => renderSettingsPage(container, { onThemeChanged, onAfterRestore }));
      }
    });
  });

  container.querySelectorAll('[data-del-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sub = subjects.find((s) => s.id === btn.dataset.delSub);
      const ok = await confirmDialog({
        title: 'Hapus Mata Pelajaran',
        message: `Yakin ingin menghapus mata pelajaran "${sub?.name || ''}"? Catatan belajar dan bank kesalahan lama tetap aman dan tidak rusak.`,
        confirmText: 'Ya, Hapus',
        cancelText: 'Batal',
        danger: true
      });
      if (!ok) return;
      await deleteSubjectSafe(btn.dataset.delSub);
      showToast('Mata pelajaran berhasil dihapus dari daftar aktif.', 'success');
      renderSettingsPage(container, { onThemeChanged, onAfterRestore });
    });
  });

  /* ========================================================================
     4. Custom Achievements CRUD
     ======================================================================== */
  container.querySelector('#settingsAddCustomAchBtn').addEventListener('click', () => {
    openCustomAchievementModal(null, () => renderSettingsPage(container, { onThemeChanged, onAfterRestore }));
  });

  container.querySelectorAll('[data-set-edit-cach]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = customAchievements.find((c) => c.id === btn.dataset.setEditCach);
      if (target) {
        openCustomAchievementModal(target, () => renderSettingsPage(container, { onThemeChanged, onAfterRestore }));
      }
    });
  });

  container.querySelectorAll('[data-set-del-cach]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Hapus Pencapaian',
        message: 'Yakin ingin menghapus pencapaian custom ini?',
        confirmText: 'Ya, Hapus',
        cancelText: 'Batal',
        danger: true
      });
      if (!ok) return;
      await deleteCustomAchievement(btn.dataset.setDelCach);
      showToast('Pencapaian custom dihapus.', 'success');
      renderSettingsPage(container, { onThemeChanged, onAfterRestore });
    });
  });

  /* ========================================================================
     5. Reminders & Notifications
     ======================================================================== */
  const timesListEl = container.querySelector('#activeTimesList');
  const renderTimesBadges = () => {
    if (!draftTimes.length) {
      timesListEl.innerHTML = `<span class="text-xs text-muted">Belum ada jam pengingat yang ditambahkan.</span>`;
      return;
    }
    timesListEl.innerHTML = draftTimes
      .sort()
      .map(
        (t) => `
        <span class="badge badge-primary" style="padding:6px 10px;font-size:0.84rem;">
          ⏰ ${escapeHtml(t)}
          <button type="button" data-rm-time="${escapeHtml(t)}" style="border:none;background:transparent;padding:0 0 0 6px;font-weight:800;" aria-label="Hapus jam ${escapeHtml(t)}">✕</button>
        </span>
      `
      )
      .join('');

    timesListEl.querySelectorAll('[data-rm-time]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftTimes = draftTimes.filter((x) => x !== btn.dataset.rmTime);
        renderTimesBadges();
      });
    });
  };
  renderTimesBadges();

  container.querySelectorAll('.quick-time-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.quickTime;
      if (!draftTimes.includes(t)) {
        draftTimes.push(t);
        renderTimesBadges();
      }
    });
  });

  container.querySelector('#addCustomTimeBtn').addEventListener('click', () => {
    const val = container.querySelector('#customTimeInput').value;
    if (!val) {
      showToast('Pilih jam terlebih dahulu.', 'warning');
      return;
    }
    if (!draftTimes.includes(val)) {
      draftTimes.push(val);
      renderTimesBadges();
    } else {
      showToast(`Jam ${val} sudah ada di daftar jadwal.`, 'info');
    }
  });

  const syncDayCheckboxes = (selectedArr) => {
    draftDays = [...selectedArr];
    container.querySelectorAll('.day-check').forEach((cb) => {
      cb.checked = draftDays.includes(Number(cb.value));
    });
  };
  container.querySelector('#daysAllBtn').addEventListener('click', () => syncDayCheckboxes([0, 1, 2, 3, 4, 5, 6]));
  container.querySelector('#daysWorkBtn').addEventListener('click', () => syncDayCheckboxes([1, 2, 3, 4, 5]));
  container.querySelector('#daysWeekendBtn').addEventListener('click', () => syncDayCheckboxes([0, 6]));

  container.querySelector('#reqNotifPermBtn').addEventListener('click', async () => {
    const nextInfo = await requestNotificationPermission();
    const badge = container.querySelector('#notifPermBadge');
    const detail = container.querySelector('#notifPermDetail');
    badge.className = `badge ${nextInfo.badgeClass}`;
    badge.textContent = `Status: ${nextInfo.label}`;
    detail.textContent = nextInfo.detail;
  });

  container.querySelector('#testNotifNowBtn').addEventListener('click', async () => {
    const soundVibrate = container.querySelector('#remSoundVibrate').checked;
    await testNotificationNow(soundVibrate);
  });

  const test5Btn = container.querySelector('#testNotif5sBtn');
  test5Btn.addEventListener('click', () => {
    if (delayedTestTimer) return;
    const soundVibrate = container.querySelector('#remSoundVibrate').checked;
    test5Btn.disabled = true;
    delayedTestTimer = startDelayedNotificationTest(
      (sec) => {
        test5Btn.textContent = `⏳ Muncul dalam ${sec} detik...`;
      },
      () => {
        delayedTestTimer = null;
        test5Btn.disabled = false;
        test5Btn.textContent = '⏱️ Tes 5 Detik (Bisa Minimize)';
      },
      soundVibrate
    );
    if (!delayedTestTimer) {
      test5Btn.disabled = false;
    }
  });

  container.querySelector('#reminderSettingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const checkedDays = [...container.querySelectorAll('.day-check')]
      .filter((cb) => cb.checked)
      .map((cb) => Number(cb.value));

    if (!draftTimes.length) {
      showToast('Tambahkan minimal satu jam pengingat belajar.', 'warning', 'Validasi Jadwal');
      return;
    }
    if (!checkedDays.length) {
      showToast('Pilih minimal satu hari pengingat.', 'warning', 'Validasi Hari');
      return;
    }

    try {
      await saveReminderSettings({
        enabled: true,
        times: draftTimes,
        days: checkedDays,
        smartMode: container.querySelector('#remSmartMode').checked,
        soundVibrate: container.querySelector('#remSoundVibrate').checked
      });
      showToast('Pengaturan notifikasi dan jadwal pengingat berhasil disimpan!', 'success');
    } catch {
      showToast('Gagal menyimpan pengaturan notifikasi.', 'error');
    }
  });

  /* ========================================================================
     6. PWA Install Actions
     ======================================================================== */
  container.querySelector('#pwaInstallBtn').addEventListener('click', () => triggerPwaInstall());
  container.querySelector('#pwaGuideBtn').addEventListener('click', () => openInstallGuideModal());
  container.querySelector('#pwaIosBtn').addEventListener('click', () => openIosInstallModal());

  /* ========================================================================
     7. Backup & Restore
     ======================================================================== */
  container.querySelector('#exportJsonBtn').addEventListener('click', () => exportDataToJson());

  const fileInput = container.querySelector('#importJsonFileInput');
  container.querySelector('#importJsonTriggerBtn').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (file) {
      handleImportJsonFile(file, () => {
        if (typeof onAfterRestore === 'function') {
          onAfterRestore();
        } else {
          renderSettingsPage(container, { onThemeChanged, onAfterRestore });
        }
      });
    }
  });

  return () => {
    if (delayedTestTimer) {
      clearInterval(delayedTestTimer);
      delayedTestTimer = null;
    }
  };
}

function openSubjectModal(existing = null, onSaved) {
  const isEdit = Boolean(existing);
  openModal({
    title: isEdit ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran',
    size: 'md',
    bodyHtml: `
      <form id="subjectModalForm" class="form-grid">
        <div class="form-group full-width">
          <label class="form-label" for="subNameInput">Nama Mata Pelajaran *</label>
          <input type="text" id="subNameInput" class="form-input" placeholder="Contoh: Penalaran Matematika" value="${escapeHtml(existing?.name || '')}" required />
        </div>
        <div class="form-group full-width">
          <label class="form-label" for="subIconInput">Ikon / Emoji (Opsional)</label>
          <input type="text" id="subIconInput" class="form-input" maxlength="8" value="${escapeHtml(existing?.icon || '📚')}" />
          <div class="flex flex-wrap gap-xs mt-sm">
            ${SUBJECT_EMOJIS.map(
              (em) => `<button type="button" class="btn btn-sm btn-secondary sub-emoji-pick" data-emoji="${em}">${em}</button>`
            ).join('')}
          </div>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="subModalCancel">Batal</button>
      <button type="button" class="btn btn-primary" id="subModalSave">Simpan</button>
    `,
    onMount: (root) => {
      const iconInput = root.querySelector('#subIconInput');
      root.querySelectorAll('.sub-emoji-pick').forEach((btn) => {
        btn.addEventListener('click', () => {
          iconInput.value = btn.dataset.emoji;
        });
      });
      root.querySelector('#subModalCancel').addEventListener('click', closeModal);
      root.querySelector('#subModalSave').addEventListener('click', async () => {
        const name = root.querySelector('#subNameInput').value.trim();
        const icon = iconInput.value.trim() || '📘';
        if (!name) {
          showToast('Nama mata pelajaran wajib diisi.', 'warning', 'Validasi');
          return;
        }
        await saveSubject({
          id: existing?.id,
          name,
          icon,
          isActive: true
        });
        closeModal();
        showToast(isEdit ? 'Mata pelajaran diperbarui!' : 'Mata pelajaran baru ditambahkan!', 'success');
        if (typeof onSaved === 'function') onSaved();
      });
    }
  });
}
