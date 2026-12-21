/**
 * BELAJARKU 5.0.0 — Halaman Tentang Belajarku
 * Official identity, version info, privacy note, and creator attribution.
 */

export async function renderAboutPage(container, { navigate }) {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h2 class="page-title">Tentang Belajarku</h2>
        <p class="page-desc">Informasi resmi platform manajemen belajar persiapan UTBK/SNBT.</p>
      </div>
    </div>

    <section class="card mb-md" aria-label="Identitas Aplikasi Belajarku">
      <div class="flex flex-wrap items-center gap-md">
        <img src="./assets/icon-192.svg" alt="Logo BELAJARKU" width="84" height="84" style="border-radius:20px;box-shadow:var(--shadow-md);" />
        <div style="flex:1;min-width:220px;">
          <div class="flex flex-wrap items-center gap-sm">
            <h2 style="margin:0;font-size:1.75rem;font-weight:800;letter-spacing:0.02em;">BELAJARKU</h2>
            <span class="badge badge-primary">v5.0.0 (Modern Redesign)</span>
          </div>
          <p class="text-secondary font-bold" style="margin:4px 0 0;font-size:1rem;">UTBK Study Dashboard</p>
          <p class="text-sm text-muted" style="margin:8px 0 0;">
            Website by <strong style="color:var(--text-main);">Rasfarilmi</strong>
          </p>
        </div>
      </div>

      <hr style="border:none;border-top:1px solid var(--border-color);margin:18px 0;" />

      <p style="margin:0 0 16px;font-size:1rem;line-height:1.7;">
        "Belajarku adalah platform belajar yang dirancang untuk membantu mengatur kegiatan belajar, mencatat perkembangan, mengevaluasi hasil tryout, dan mempersiapkan UTBK dengan lebih terstruktur."
      </p>

      <div class="grid-3">
        <div class="list-card">
          <div class="text-xs text-muted">Versi Dashboard</div>
          <div class="font-bold mt-sm">5.0.0 (Modern Redesign)</div>
        </div>
        <div class="list-card">
          <div class="text-xs text-muted">Dikembangkan Oleh</div>
          <div class="font-bold mt-sm">Website by Rasfarilmi</div>
        </div>
        <div class="list-card">
          <div class="text-xs text-muted">Hak Cipta</div>
          <div class="font-bold mt-sm">© 2026 Belajarku. All rights reserved.</div>
        </div>
      </div>
    </section>

    <section class="grid-2 mb-md" aria-label="Fitur Utama & Privasi Data">
      <div class="card">
        <h3 class="card-title mb-sm">🚀 Modul Terintegrasi</h3>
        <ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:0.9rem;" class="text-secondary">
          <li><strong>Beranda:</strong> Profil target PTN, countdown UTBK real-time, statistik, dan streak harian.</li>
          <li><strong>Kalender Belajar:</strong> Pemantauan visual harian beserta dokumentasi foto kegiatan.</li>
          <li><strong>Belajar Harian:</strong> Pencatatan lengkap sesi belajar, buku, soal, dan galeri foto zoom/pan.</li>
          <li><strong>Bank Kesalahan:</strong> Pencatatan soal keliru, solusi cepat, dan peringkat kelemahan otomatis.</li>
          <li><strong>Tryout UTBK & INTEN:</strong> Pencatatan terpisah dengan analisis detail masing-masing sistem.</li>
          <li><strong>Progress & Pencapaian:</strong> Beragam jenis grafik dan sistem gamifikasi konsistensi belajar.</li>
        </ul>
      </div>

      <div class="card">
        <h3 class="card-title mb-sm">🔒 Privasi & Penyimpanan Lokal</h3>
        <p class="text-sm text-secondary" style="margin:0 0 12px;line-height:1.65;">
          Seluruh data belajar, skor tryout, bank kesalahan, dan dokumentasi foto disimpan secara lokal di perangkat kamu menggunakan <strong>IndexedDB</strong> dan <strong>localStorage</strong>. Data tidak dikirim ke server luar tanpa izin kamu, dan dapat dicadangkan kapan saja melalui fitur Export/Import JSON.
        </p>
        <div class="btn-group">
          <button type="button" class="btn btn-primary btn-sm" id="aboutGoHomeBtn">Kembali ke Beranda</button>
          <button type="button" class="btn btn-outline btn-sm" id="aboutGoSettingsBtn">Backup & Pengaturan</button>
        </div>
      </div>
    </section>
  `;

  container.querySelector('#aboutGoHomeBtn')?.addEventListener('click', () => navigate('beranda'));
  container.querySelector('#aboutGoSettingsBtn')?.addEventListener('click', () => navigate('pengaturan'));
}
