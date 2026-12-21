/**
 * BELAJARKU 5.0.0 — Halaman Beranda
 * Displays student profile, real-time UTBK CALLING countdown,
 * today's motivation, 4 core stat cards, latest activity, and active streak.
 */

import { getAllDatabaseData } from '../db.js';
import { computeDashboardMetrics, formatHours } from '../stats.js';
import { escapeHtml, formatDateIndo } from '../ui.js';

let countdownTimer = null;

function clearCountdownTimer() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function getCountdownParts(dateStr) {
  if (!dateStr) return null;
  // Parse YYYY-MM-DD at 07:00 local time (morning exam start) or full ISO datetime
  const target = dateStr.includes('T')
    ? new Date(dateStr)
    : (() => {
        const [y, m, d] = dateStr.split('-').map(Number);
        return new Date(y, (m || 1) - 1, d || 1, 7, 0, 0);
      })();

  if (Number.isNaN(target.getTime())) return null;

  const diffMs = target.getTime() - Date.now();
  if (diffMs <= 0) {
    return { reached: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return { reached: false, days, hours, minutes, seconds };
}

export async function renderHomePage(container, { navigate }) {
  clearCountdownTimer();

  const data = await getAllDatabaseData();
  const profile = data.profile || {};
  const metrics = computeDashboardMetrics(data);

  const displayName = profile.name?.trim() || 'Siswa Ambis';
  const displayUniv = profile.university?.trim() || 'Belum Diatur';
  const displayMajor = profile.major?.trim() || 'Belum Diatur';
  const displayTarget = Number(profile.targetScore) || 0;
  const displayMotivation = profile.motivation?.trim()
    ? `"${profile.motivation.trim()}"`
    : 'Belum ada motivasi yang diatur di Pengaturan.';

  const latest = metrics.latestActivity;
  const streak = metrics.streakInfo.currentStreak;

  container.innerHTML = `
    <!-- Hero Row: Student Profile & UTBK CALLING Countdown -->
    <div class="hero-grid">
      <section class="card profile-hero-card" aria-label="Profil Siswa">
        <div class="profile-hero-inner">
          <div class="univ-logo-box" title="Logo Universitas Impian">
            ${
              profile.univLogo
                ? `<img src="${escapeHtml(profile.univLogo)}" alt="Logo ${escapeHtml(displayUniv)}" />`
                : `<span aria-hidden="true">🎓</span>`
            }
          </div>
          <div style="flex:1;min-width:0;">
            <div class="flex-between flex-wrap" style="gap:8px;">
              <h2 class="profile-hero-name">${escapeHtml(displayName)}</h2>
              <button type="button" class="btn btn-sm" id="homeEditProfileBtn" style="background:rgba(255,255,255,0.2);color:#fff;border:1px solid rgba(255,255,255,0.3);">
                ⚙️ Atur Profil
              </button>
            </div>
            <div class="profile-hero-meta">
              <span>🏛️ <strong>Target Univ:</strong> ${escapeHtml(displayUniv)}</span>
            </div>
            <div class="profile-hero-meta" style="margin-top:4px;">
              <span>🎯 <strong>Jurusan:</strong> ${escapeHtml(displayMajor)}</span>
              <span>|</span>
              <span>📊 <strong>Target Skor:</strong> ${displayTarget}</span>
            </div>
            ${
              displayTarget > 0 && metrics.utbkAvgScore > 0
                ? `<div class="profile-target-pill">
                    Rata-rata UTBK saat ini: ${metrics.utbkAvgScore} (${Math.min(100, Math.round((metrics.utbkAvgScore / displayTarget) * 100))}% dari target)
                  </div>`
                : ''
            }
          </div>
        </div>
      </section>

      <section class="card countdown-card" aria-label="Countdown UTBK">
        <div class="countdown-header">
          <div>
            <h2 class="countdown-title">UTBK CALLING</h2>
            <p class="text-xs text-muted" style="margin:2px 0 0;">
              ${profile.utbkDate ? `Target Tanggal: ${escapeHtml(formatDateIndo(profile.utbkDate))}` : 'Jadwal UTBK belum dikonfigurasi'}
            </p>
          </div>
          <span class="alarm-icon" aria-hidden="true">⏰</span>
        </div>

        <div id="utbkCountdownSlot"></div>
      </section>
    </div>

    <!-- Motivasi Hari Ini -->
    <section class="card motivation-card" aria-label="Motivasi Hari Ini">
      <div class="flex-between">
        <h3 class="card-title">✨ Motivasi Hari Ini</h3>
        <button type="button" class="btn btn-sm btn-outline" id="homeEditMotivasiBtn">Ubah</button>
      </div>
      <p class="motivation-quote ${profile.motivation?.trim() ? '' : 'text-muted'}" style="${profile.motivation?.trim() ? '' : 'font-style:normal;font-size:0.94rem;'}">
        ${escapeHtml(displayMotivation)}
      </p>
    </section>

    <!-- 4 Kartu Statistik Utama -->
    <section class="stats-grid" aria-label="Statistik Utama Belajar">
      <article class="card stat-card">
        <div class="stat-icon" style="background:var(--primary-soft);color:var(--primary);" aria-hidden="true">⏱️</div>
        <div>
          <div class="stat-value">${escapeHtml(metrics.totalHoursLabel)}</div>
          <div class="stat-label">Total Waktu Belajar</div>
        </div>
      </article>

      <article class="card stat-card">
        <div class="stat-icon" style="background:var(--info-soft);color:var(--info);" aria-hidden="true">✍️</div>
        <div>
          <div class="stat-value">${metrics.totalQuestions} Soal</div>
          <div class="stat-label">Soal Dikerjakan</div>
        </div>
      </article>

      <article class="card stat-card">
        <div class="stat-icon" style="background:var(--purple-soft);color:var(--purple);" aria-hidden="true">📝</div>
        <div>
          <div class="stat-value">${metrics.utbkCount} Kali</div>
          <div class="stat-label">TO UTBK Diikuti</div>
        </div>
      </article>

      <article class="card stat-card">
        <div class="stat-icon" style="background:var(--success-soft);color:var(--success);" aria-hidden="true">📈</div>
        <div>
          <div class="stat-value">${metrics.utbkAvgScore}</div>
          <div class="stat-label">Rata-rata Skor UTBK</div>
        </div>
      </article>
    </section>

    <!-- Bottom Grid: Aktivitas Terakhir & Streak Belajar Aktif -->
    <div class="grid-2">
      <section class="card" aria-label="Aktivitas Terakhir">
        <div class="card-header">
          <div>
            <h3 class="card-title">🕒 Aktivitas Terakhir</h3>
            <p class="card-subtitle">Catatan kegiatan belajar terbaru kamu</p>
          </div>
          <button type="button" class="btn btn-sm btn-outline" id="homeAllLogsBtn">Lihat Semua</button>
        </div>

        ${
          latest
            ? `
            <div class="list-card">
              <div class="list-card-header">
                <div>
                  <span class="badge badge-primary">${escapeHtml(latest.subjectIconSnapshot || '📘')} ${escapeHtml(latest.subjectNameSnapshot || 'Umum')}</span>
                  <h4 style="margin:8px 0 4px;font-size:1rem;">${escapeHtml(latest.bookTitle || latest.chapterPages || 'Sesi Belajar Harian')}</h4>
                </div>
                <span class="text-xs text-muted font-bold">${escapeHtml(formatDateIndo(latest.date))}</span>
              </div>
              <div class="list-card-meta">
                <span>⏱️ ${formatHours(latest.duration)} Jam</span>
                <span>✍️ ${latest.questionCount || 0} Soal</span>
                ${latest.location ? `<span>📍 ${escapeHtml(latest.location)}</span>` : ''}
                ${latest.chapterPages ? `<span>📖 ${escapeHtml(latest.chapterPages)}</span>` : ''}
              </div>
              ${latest.notes ? `<p class="text-sm text-secondary" style="margin:10px 0 0;">${escapeHtml(latest.notes)}</p>` : ''}
            </div>
          `
            : `
            <div class="empty-state" style="padding:26px 16px;">
              <div class="empty-state-icon">📚</div>
              <p style="margin:0;">Belum ada catatan aktivitas belajar.</p>
            </div>
          `
        }
      </section>

      <section class="card streak-card" aria-label="Streak Belajar Aktif">
        <div>
          <div class="card-header" style="margin-bottom:10px;">
            <div>
              <h3 class="card-title">🔥 Streak Belajar Aktif</h3>
              <p class="card-subtitle">Konsistensi belajar harian (zona waktu lokal)</p>
            </div>
            <span class="badge ${metrics.streakInfo.studiedToday ? 'badge-success' : 'badge-warning'}">
              ${metrics.streakInfo.studiedToday ? '✓ Sudah belajar hari ini' : '⏳ Belum tercatat hari ini'}
            </span>
          </div>

          <div class="streak-display">
            <div class="streak-flame" aria-hidden="true">🔥</div>
            <div>
              <div class="streak-count">🔥 ${streak} Hari</div>
              <div class="text-xs text-muted" style="margin-top:4px;">
                Rekor streak terpanjang: <strong>${metrics.streakInfo.longestStreak} Hari</strong>
              </div>
            </div>
          </div>

          <p class="text-sm text-secondary mt-sm">
            ${
              streak === 0
                ? 'Mulai catat sesi belajarmu hari ini untuk menyalakan api streak!'
                : metrics.streakInfo.studiedToday
                ? 'Mantap! Hari ini sudah tercatat dalam streak belajarmu. Pertahankan!'
                : 'Jangan sampai streak kamu terputus! Catat sesi belajar hari ini sebelum berganti hari.'
            }
          </p>
        </div>

        <button type="button" class="btn btn-primary btn-lg" id="homeCtaDailyBtn" style="width:100%;">
          📝 Catat Belajar Harian Sekarang
        </button>
      </section>
    </div>
  `;

  // Render & tick countdown safely
  const countdownSlot = container.querySelector('#utbkCountdownSlot');
  const updateCountdownUI = () => {
    if (!countdownSlot || !document.body.contains(countdownSlot)) {
      clearCountdownTimer();
      return;
    }

    if (!profile.utbkDate) {
      countdownSlot.innerHTML = `
        <div class="empty-state" style="padding:14px;">
          <p class="text-sm" style="margin:0 0 10px;">Tanggal UTBK belum diatur.</p>
          <button type="button" class="btn btn-sm btn-soft-primary" id="setUtbkDateBtn">Atur Tanggal UTBK</button>
        </div>
      `;
      countdownSlot.querySelector('#setUtbkDateBtn')?.addEventListener('click', () => navigate('pengaturan'));
      clearCountdownTimer();
      return;
    }

    const parts = getCountdownParts(profile.utbkDate);
    if (!parts) {
      countdownSlot.innerHTML = `<p class="text-sm text-muted">Format tanggal UTBK tidak valid.</p>`;
      clearCountdownTimer();
      return;
    }

    if (parts.reached) {
      countdownSlot.innerHTML = `
        <div class="list-card" style="text-align:center;border-color:var(--success);background:var(--success-soft);">
          <div class="font-bold text-success" style="font-size:1.05rem;">🎯 Hari H UTBK Telah Tiba!</div>
          <p class="text-xs text-secondary" style="margin:4px 0 0;">Semoga sukses meraih universitas impian!</p>
        </div>
      `;
      clearCountdownTimer();
      return;
    }

    countdownSlot.innerHTML = `
      <div class="countdown-grid">
        <div class="countdown-box">
          <span class="countdown-num">${String(parts.days).padStart(2, '0')}</span>
          <span class="countdown-unit">Hari</span>
        </div>
        <div class="countdown-box">
          <span class="countdown-num">${String(parts.hours).padStart(2, '0')}</span>
          <span class="countdown-unit">Jam</span>
        </div>
        <div class="countdown-box">
          <span class="countdown-num">${String(parts.minutes).padStart(2, '0')}</span>
          <span class="countdown-unit">Menit</span>
        </div>
        <div class="countdown-box">
          <span class="countdown-num">${String(parts.seconds).padStart(2, '0')}</span>
          <span class="countdown-unit">Detik</span>
        </div>
      </div>
    `;
  };

  updateCountdownUI();
  if (profile.utbkDate) {
    countdownTimer = setInterval(updateCountdownUI, 1000);
  }

  // Navigation buttons
  container.querySelector('#homeEditProfileBtn')?.addEventListener('click', () => navigate('pengaturan'));
  container.querySelector('#homeEditMotivasiBtn')?.addEventListener('click', () => navigate('pengaturan'));
  container.querySelector('#homeAllLogsBtn')?.addEventListener('click', () => navigate('belajar-harian'));
  container.querySelector('#homeCtaDailyBtn')?.addEventListener('click', () => navigate('belajar-harian'));

  return () => {
    clearCountdownTimer();
  };
}
