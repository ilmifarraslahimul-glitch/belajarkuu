/**
 * BELAJARKU 5.0.0 — Halaman Beranda
 * Editorial student profile, UTBK CALLING with live countdown + quick inline date setter,
 * today's motivation, 4 core metric tiles, latest activity, and redesigned 7-day Streak card.
 */

import { getAllDatabaseData, getLocalDateString, saveProfile } from '../db.js';
import { computeDashboardMetrics, formatHours } from '../stats.js';
import { escapeHtml, formatDateIndo, showToast } from '../ui.js';

let countdownTimer = null;

function clearCountdownTimer() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function getCountdownParts(dateStr) {
  if (!dateStr) return null;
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

function buildLast7DaysStreakStrip(activeDatesSet) {
  const shortDays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const today = new Date();
  const todayStr = getLocalDateString(today);
  const nodes = [];

  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const dateStr = getLocalDateString(dt);
    const isToday = dateStr === todayStr;
    const isDone = activeDatesSet.has(dateStr);
    const dayLabel = isToday ? 'Hari Ini' : shortDays[dt.getDay()];

    let stateClass = 'is-missed';
    let symbolHtml = '<span class="streak-dot-empty"></span>';

    if (isDone) {
      stateClass = 'is-done';
      symbolHtml = `
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      `;
    } else if (isToday) {
      stateClass = 'is-today-pending';
      symbolHtml = '<span class="streak-dot-pending"></span>';
    }

    nodes.push(`
      <div class="streak-day-item ${isToday ? 'is-today' : ''}" title="${escapeHtml(formatDateIndo(dateStr))}">
        <span class="streak-day-circle ${stateClass}">${symbolHtml}</span>
        <span class="streak-day-label">${escapeHtml(dayLabel)}</span>
      </div>
    `);
  }

  return nodes.join('');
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
  const weekStripHtml = buildLast7DaysStreakStrip(metrics.streakInfo.activeDatesSet);

  container.innerHTML = `
    <!-- Hero Row: Student Profile & UTBK CALLING Countdown -->
    <div class="hero-grid">
      <section class="card profile-hero-card" aria-label="Profil Siswa">
        <div class="profile-hero-inner">
          <div class="univ-logo-box" title="Logo Universitas Impian">
            ${
              profile.univLogo
                ? `<img src="${escapeHtml(profile.univLogo)}" alt="Logo ${escapeHtml(displayUniv)}" />`
                : `
                  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="color:#dbeafe;" aria-hidden="true">
                    <path d="M22 10v6M2 10l10-5 10 5-10 5z"></path>
                    <path d="M6 12v5c3 3 9 3 12 0v-5"></path>
                  </svg>
                `
            }
          </div>
          <div style="flex:1;min-width:0;">
            <div class="flex-between flex-wrap" style="gap:8px;">
              <h2 class="profile-hero-name">${escapeHtml(displayName)}</h2>
              <button type="button" class="btn btn-sm" id="homeEditProfileBtn" style="background:rgba(255,255,255,0.12);color:#fff;border:1px solid rgba(255,255,255,0.22);">
                Atur Profil
              </button>
            </div>
            <div class="profile-hero-meta">
              <span><strong>Target Univ:</strong> ${escapeHtml(displayUniv)}</span>
            </div>
            <div class="profile-hero-meta" style="margin-top:4px;">
              <span><strong>Jurusan:</strong> ${escapeHtml(displayMajor)}</span>
              <span aria-hidden="true">•</span>
              <span><strong>Target Skor:</strong> ${displayTarget}</span>
            </div>
            ${
              displayTarget > 0 && metrics.utbkAvgScore > 0
                ? `<div class="profile-target-pill">
                    Rata-rata UTBK: ${metrics.utbkAvgScore} (${Math.min(100, Math.round((metrics.utbkAvgScore / displayTarget) * 100))}% dari target)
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
            <p class="text-xs text-muted" id="utbkCountdownSub" style="margin:3px 0 0;">
              ${profile.utbkDate ? `Target: ${escapeHtml(formatDateIndo(profile.utbkDate))}` : 'Tanggal UTBK belum diatur'}
            </p>
          </div>
          <div class="countdown-header-right">
            <span class="alarm-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--primary);">
                <circle cx="12" cy="13" r="8"></circle>
                <path d="M12 9v4l2 2"></path>
                <path d="M5 3 2 6"></path>
                <path d="m22 6-3-3"></path>
              </svg>
            </span>
          </div>
        </div>

        <div id="utbkCountdownSlot"></div>

        <div class="countdown-footer-bar" id="utbkCountdownActions">
          <div class="countdown-inline-picker ${profile.utbkDate ? 'hidden' : ''}" id="utbkInlinePickerRow">
            <input type="date" id="homeQuickUtbkDate" class="form-input form-input-compact" value="${escapeHtml(profile.utbkDate || '')}" aria-label="Pilih Tanggal Target UTBK" />
            <button type="button" class="btn btn-sm btn-primary" id="homeSaveUtbkDateBtn">Set Tanggal</button>
          </div>
          ${
            profile.utbkDate
              ? `<div class="flex-between mt-sm">
                  <span class="text-xs text-muted" id="utbkDaysLeftNote">Menghitung mundur real-time</span>
                  <button type="button" class="btn btn-sm btn-outline" id="homeToggleDateEditBtn">Ubah Tanggal</button>
                </div>`
              : ''
          }
        </div>
      </section>
    </div>

    <!-- Motivasi Hari Ini -->
    <section class="card motivation-card" aria-label="Motivasi Hari Ini">
      <div class="flex-between">
        <h3 class="card-title">Motivasi Hari Ini</h3>
        <button type="button" class="btn btn-sm btn-outline" id="homeEditMotivasiBtn">Ubah</button>
      </div>
      <p class="motivation-quote ${profile.motivation?.trim() ? '' : 'text-muted'}" style="${profile.motivation?.trim() ? '' : 'font-style:normal;font-size:0.9rem;'}">
        ${escapeHtml(displayMotivation)}
      </p>
    </section>

    <!-- 4 Kartu Statistik Utama -->
    <section class="stats-grid" aria-label="Statistik Utama Belajar">
      <article class="card stat-card">
        <div class="stat-icon" style="background:var(--primary-soft);color:var(--primary);" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <polyline points="12 6 12 12 16 14"></polyline>
          </svg>
        </div>
        <div>
          <div class="stat-value">${escapeHtml(metrics.totalHoursLabel)}</div>
          <div class="stat-label">Total Waktu Belajar</div>
        </div>
      </article>

      <article class="card stat-card">
        <div class="stat-icon" style="background:var(--info-soft);color:var(--info);" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9"></path>
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
          </svg>
        </div>
        <div>
          <div class="stat-value">${metrics.totalQuestions} Soal</div>
          <div class="stat-label">Soal Dikerjakan</div>
        </div>
      </article>

      <article class="card stat-card">
        <div class="stat-icon" style="background:var(--purple-soft);color:var(--purple);" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 11l3 3L22 4"></path>
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
          </svg>
        </div>
        <div>
          <div class="stat-value">${metrics.utbkCount} Kali</div>
          <div class="stat-label">TO UTBK Diikuti</div>
        </div>
      </article>

      <article class="card stat-card">
        <div class="stat-icon" style="background:var(--success-soft);color:var(--success);" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline>
            <polyline points="17 6 23 6 23 12"></polyline>
          </svg>
        </div>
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
            <h3 class="card-title">Aktivitas Terakhir</h3>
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
                  <h4 style="margin:8px 0 4px;font-size:0.98rem;">${escapeHtml(latest.bookTitle || latest.chapterPages || 'Sesi Belajar Harian')}</h4>
                </div>
                <span class="text-xs text-muted font-bold">${escapeHtml(formatDateIndo(latest.date))}</span>
              </div>
              <div class="list-card-meta">
                <span>Durasi: ${formatHours(latest.duration)} Jam</span>
                <span>•</span>
                <span>${latest.questionCount || 0} Soal</span>
                ${latest.location ? `<span>•</span><span>${escapeHtml(latest.location)}</span>` : ''}
                ${latest.chapterPages ? `<span>•</span><span>${escapeHtml(latest.chapterPages)}</span>` : ''}
              </div>
              ${latest.notes ? `<p class="text-sm text-secondary" style="margin:10px 0 0;">${escapeHtml(latest.notes)}</p>` : ''}
            </div>
          `
            : `
            <div class="empty-state" style="padding:28px 16px;">
              <p class="text-sm" style="margin:0;">Belum ada catatan aktivitas belajar.</p>
            </div>
          `
        }
      </section>

      <!-- Redesigned Streak Belajar Aktif Card -->
      <section class="card streak-card" aria-label="Streak Belajar Aktif">
        <div>
          <div class="card-header" style="margin-bottom:14px;">
            <div>
              <h3 class="card-title">Streak Belajar Aktif</h3>
              <p class="card-subtitle">Konsistensi harian berdasarkan zona waktu lokal</p>
            </div>
            <span class="badge ${metrics.streakInfo.studiedToday ? 'badge-success' : 'badge-warning'}">
              ${metrics.streakInfo.studiedToday ? 'Sudah belajar hari ini' : 'Belum tercatat hari ini'}
            </span>
          </div>

          <div class="streak-hero-row">
            <div class="streak-main-stat">
              <div class="streak-flame-badge ${streak > 0 ? 'is-active' : ''}" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                  <path d="M12.7 2.2c.3.7.4 1.6.1 2.5-.3.9-.9 1.6-1.4 2.3-.8 1-1.4 1.9-1.4 3.2 0 .9.4 1.8 1.1 2.4-.2-1.1.3-2.2 1.2-2.9.6-.5 1.3-.9 1.8-1.5.5-.6.8-1.3.9-2.1 2.2 1.5 3.7 4 3.7 6.9 0 4.4-3.3 8-7.7 8S3.3 17.4 3.3 13c0-3.1 1.7-5.8 4.4-7.4-.1 1 .2 2 .8 2.8.2-2.3 1.7-4.7 4.2-6.2z"/>
                </svg>
              </div>
              <div>
                <div class="streak-count">
                  <span class="streak-num">${streak}</span>
                  <span class="streak-unit">Hari</span>
                </div>
                <div class="text-xs text-muted">
                  ${streak > 0 ? 'Api belajar sedang menyala' : 'Siap dinyalakan hari ini'}
                </div>
              </div>
            </div>

            <div class="streak-best-pill">
              <span class="streak-best-label">Rekor Terbaik</span>
              <span class="streak-best-val">${metrics.streakInfo.longestStreak} Hari</span>
            </div>
          </div>

          <div class="streak-week-panel" aria-label="Aktivitas 7 Hari Terakhir">
            <div class="streak-week-header">
              <span class="text-xs font-bold text-secondary">7 Hari Terakhir</span>
              <span class="text-xs text-muted">
                ${
                  streak === 0
                    ? 'Catat 1 sesi belajar untuk memulai'
                    : metrics.streakInfo.studiedToday
                    ? 'Target hari ini terpenuhi'
                    : 'Belajar hari ini agar streak berlanjut'
                }
              </span>
            </div>
            <div class="streak-week-strip">
              ${weekStripHtml}
            </div>
          </div>
        </div>

        <button type="button" class="btn btn-primary btn-lg" id="homeCtaDailyBtn" style="width:100%;">
          Catat Belajar Harian Sekarang
        </button>
      </section>
    </div>
  `;

  // Render & tick countdown directly under UTBK CALLING
  const countdownSlot = container.querySelector('#utbkCountdownSlot');
  const daysLeftNote = container.querySelector('#utbkDaysLeftNote');

  const renderCountdownBoxes = (d, h, m, s, isUnset = false) => {
    countdownSlot.innerHTML = `
      <div class="countdown-grid ${isUnset ? 'is-unset' : ''}">
        <div class="countdown-box">
          <span class="countdown-num">${d}</span>
          <span class="countdown-unit">Hari</span>
        </div>
        <div class="countdown-box">
          <span class="countdown-num">${h}</span>
          <span class="countdown-unit">Jam</span>
        </div>
        <div class="countdown-box">
          <span class="countdown-num">${m}</span>
          <span class="countdown-unit">Menit</span>
        </div>
        <div class="countdown-box">
          <span class="countdown-num">${s}</span>
          <span class="countdown-unit">Detik</span>
        </div>
      </div>
    `;
  };

  const updateCountdownUI = () => {
    if (!countdownSlot || !document.body.contains(countdownSlot)) {
      clearCountdownTimer();
      return;
    }

    if (!profile.utbkDate) {
      renderCountdownBoxes('--', '--', '--', '--', true);
      clearCountdownTimer();
      return;
    }

    const parts = getCountdownParts(profile.utbkDate);
    if (!parts) {
      renderCountdownBoxes('--', '--', '--', '--', true);
      clearCountdownTimer();
      return;
    }

    if (parts.reached) {
      countdownSlot.innerHTML = `
        <div class="list-card" style="text-align:center;border-color:var(--success);background:var(--success-soft);">
          <div class="font-bold text-success" style="font-size:1rem;">Hari H UTBK Telah Tiba!</div>
          <p class="text-xs text-secondary" style="margin:4px 0 0;">Semoga sukses meraih universitas impian!</p>
        </div>
      `;
      if (daysLeftNote) daysLeftNote.textContent = 'Hari pelaksanaan telah tercapai';
      clearCountdownTimer();
      return;
    }

    renderCountdownBoxes(
      String(parts.days).padStart(2, '0'),
      String(parts.hours).padStart(2, '0'),
      String(parts.minutes).padStart(2, '0'),
      String(parts.seconds).padStart(2, '0'),
      false
    );
    if (daysLeftNote) {
      daysLeftNote.textContent = `${parts.days} hari lagi menuju ujian`;
    }
  };

  updateCountdownUI();
  if (profile.utbkDate) {
    countdownTimer = setInterval(updateCountdownUI, 1000);
  }

  // Quick inline UTBK target date setter
  const inlinePickerRow = container.querySelector('#utbkInlinePickerRow');
  container.querySelector('#homeToggleDateEditBtn')?.addEventListener('click', () => {
    inlinePickerRow?.classList.toggle('hidden');
  });

  container.querySelector('#homeSaveUtbkDateBtn')?.addEventListener('click', async () => {
    const newDate = container.querySelector('#homeQuickUtbkDate')?.value;
    if (!newDate) {
      showToast('Pilih tanggal target UTBK terlebih dahulu.', 'warning');
      return;
    }
    try {
      await saveProfile({ utbkDate: newDate });
      showToast('Tanggal target UTBK berhasil diperbarui!', 'success');
      await renderHomePage(container, { navigate });
    } catch {
      showToast('Gagal menyimpan tanggal UTBK.', 'error');
    }
  });

  // Navigation buttons
  container.querySelector('#homeEditProfileBtn')?.addEventListener('click', () => navigate('pengaturan'));
  container.querySelector('#homeEditMotivasiBtn')?.addEventListener('click', () => navigate('pengaturan'));
  container.querySelector('#homeAllLogsBtn')?.addEventListener('click', () => navigate('belajar-harian'));
  container.querySelector('#homeCtaDailyBtn')?.addEventListener('click', () => navigate('belajar-harian'));

  return () => {
    clearCountdownTimer();
  };
}
