/**
 * BELAJARKU 5.0.0 — Halaman Kalender Belajar
 * Interactive monthly calendar (Min–Sab), real database status indicators
 * (Merah: Off/Tidak Belajar, Hijau: Belajar Harian, Ungu: Ada Tryout),
 * date details, add/edit activity + multi-photo form, and Lightbox gallery.
 */

import {
  deleteStudyLog,
  getAllDatabaseData,
  getLocalDateString,
  getPhotosMap,
  getSubjects,
  saveStudyLog
} from '../db.js';
import { formatHours } from '../stats.js';
import {
  checkAndNotifyAchievements,
  closeModal,
  confirmDialog,
  escapeHtml,
  formatDateLongIndo,
  openLightbox,
  openModal,
  showToast,
  validateAndStoreImageFiles
} from '../ui.js';

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

let calState = {
  year: new Date().getFullYear(),
  month: new Date().getMonth(),
  selectedDate: getLocalDateString(new Date())
};

function toDateStr(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export async function renderCalendarPage(container) {
  const data = await getAllDatabaseData();
  const todayStr = getLocalDateString(new Date());

  // Index logs and tryouts by date
  const logsByDate = new Map();
  for (const log of data.studyLogs || []) {
    if (!log.date) continue;
    if (!logsByDate.has(log.date)) logsByDate.set(log.date, []);
    logsByDate.get(log.date).push(log);
  }

  const tryoutsByDate = new Map();
  for (const to of data.tryoutsUtbk || []) {
    if (!to.date) continue;
    if (!tryoutsByDate.has(to.date)) tryoutsByDate.set(to.date, []);
    tryoutsByDate.get(to.date).push({ ...to, kind: 'UTBK' });
  }
  for (const to of data.tryoutsInten || []) {
    if (!to.date) continue;
    if (!tryoutsByDate.has(to.date)) tryoutsByDate.set(to.date, []);
    tryoutsByDate.get(to.date).push({ ...to, kind: 'INTEN' });
  }

  const firstDayOfMonth = new Date(calState.year, calState.month, 1);
  const startWeekday = firstDayOfMonth.getDay(); // 0 = Min .. 6 = Sab
  const daysInMonth = new Date(calState.year, calState.month + 1, 0).getDate();
  const daysInPrevMonth = new Date(calState.year, calState.month, 0).getDate();

  const cells = [];
  // Leading days from previous month
  for (let i = startWeekday - 1; i >= 0; i--) {
    const dayNum = daysInPrevMonth - i;
    const prevDate = new Date(calState.year, calState.month - 1, dayNum);
    cells.push({
      dateStr: getLocalDateString(prevDate),
      dayNum,
      inCurrentMonth: false
    });
  }
  // Days in current month
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      dateStr: toDateStr(calState.year, calState.month, d),
      dayNum: d,
      inCurrentMonth: true
    });
  }
  // Trailing days to complete weeks
  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const needed = 7 - remainder;
    for (let d = 1; d <= needed; d++) {
      const nextDate = new Date(calState.year, calState.month + 1, d);
      cells.push({
        dateStr: getLocalDateString(nextDate),
        dayNum: d,
        inCurrentMonth: false
      });
    }
  }

  const selectedLogs = logsByDate.get(calState.selectedDate) || [];
  const selectedTryouts = tryoutsByDate.get(calState.selectedDate) || [];

  // Load all photo IDs used on selected date
  const allSelectedPhotoIds = [];
  for (const l of selectedLogs) {
    if (l.coverPhotoId) allSelectedPhotoIds.push(l.coverPhotoId);
    (l.studyPhotoIds || []).forEach((id) => allSelectedPhotoIds.push(id));
    (l.notePhotoIds || []).forEach((id) => allSelectedPhotoIds.push(id));
  }
  const photosMap = await getPhotosMap(allSelectedPhotoIds);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h2 class="page-title">Kalender Belajar</h2>
        <p class="page-desc">Pantau konsistensi harian, riwayat tryout, dan dokumentasi belajar per tanggal.</p>
      </div>
      <div class="btn-group">
        <button type="button" class="btn btn-outline" id="calTodayBtn">Hari Ini</button>
        <button type="button" class="btn btn-primary" id="calQuickAddBtn">+ Tambah Aktivitas</button>
      </div>
    </div>

    <div class="calendar-layout">
      <!-- Monthly Grid -->
      <section class="card calendar-card" aria-label="Kalender Bulanan">
        <div class="calendar-header-nav">
          <button type="button" class="icon-btn" id="calPrevMonthBtn" aria-label="Bulan Sebelumnya">◀</button>
          <h3 class="calendar-month-title">${MONTHS_ID[calState.month]} ${calState.year}</h3>
          <button type="button" class="icon-btn" id="calNextMonthBtn" aria-label="Bulan Berikutnya">▶</button>
        </div>

        <div class="calendar-weekdays" role="row">
          ${WEEKDAYS.map((w) => `<div class="calendar-weekday" role="columnheader">${w}</div>`).join('')}
        </div>

        <div class="calendar-grid" id="calendarGrid">
          ${cells
            .map((cell) => {
              const dayLogs = logsByDate.get(cell.dateStr) || [];
              const dayTryouts = tryoutsByDate.get(cell.dateStr) || [];
              const hasStudy = dayLogs.length > 0;
              const hasTryout = dayTryouts.length > 0;
              const isPastOrToday = cell.dateStr <= todayStr;
              const isOff = isPastOrToday && !hasStudy && !hasTryout && cell.inCurrentMonth;

              let statusClass = '';
              if (hasStudy && hasTryout) statusClass = 'status-both';
              else if (hasStudy) statusClass = 'status-green';
              else if (hasTryout) statusClass = 'status-purple';
              else if (isOff) statusClass = 'status-red';

              const classes = [
                'calendar-day',
                cell.inCurrentMonth ? '' : 'other-month',
                cell.dateStr === todayStr ? 'today' : '',
                cell.dateStr === calState.selectedDate ? 'selected' : '',
                statusClass
              ]
                .filter(Boolean)
                .join(' ');

              return `
                <button type="button" class="${classes}" data-date="${cell.dateStr}" aria-label="${escapeHtml(formatDateLongIndo(cell.dateStr))}">
                  <span class="cal-day-num">${cell.dayNum}</span>
                  <span class="calendar-dots">
                    ${hasStudy ? `<span class="cal-dot green" title="${dayLogs.length} Aktivitas Belajar"></span>` : ''}
                    ${hasTryout ? `<span class="cal-dot purple" title="${dayTryouts.length} Tryout"></span>` : ''}
                    ${isOff ? `<span class="cal-dot red" title="Off / Tidak Belajar"></span>` : ''}
                  </span>
                </button>
              `;
            })
            .join('')}
        </div>

        <div class="calendar-legend" aria-label="Legenda Status Kalender">
          <span class="legend-item"><span class="cal-dot red"></span> Off / Tidak Belajar</span>
          <span class="legend-item"><span class="cal-dot green"></span> Belajar Harian</span>
          <span class="legend-item"><span class="cal-dot purple"></span> Ada Tryout</span>
        </div>
      </section>

      <!-- Selected Date Details -->
      <section class="card date-detail-panel" aria-label="Detail Tanggal">
        <div class="card-header">
          <div>
            <h3 class="card-title">📅 Detail Tanggal</h3>
            <p class="card-subtitle">${escapeHtml(formatDateLongIndo(calState.selectedDate))}</p>
          </div>
          <button type="button" class="btn btn-sm btn-primary" id="calAddSelectedBtn">+ Tambah</button>
        </div>

        ${
          selectedTryouts.length > 0
            ? `
            <div class="mb-md">
              <div class="text-xs font-bold text-muted mb-sm">TRYOUT PADA TANGGAL INI</div>
              <div class="item-list">
                ${selectedTryouts
                  .map(
                    (to) => `
                    <div class="list-card" style="border-left:4px solid var(--purple);">
                      <div class="flex-between">
                        <span class="badge badge-purple">Tryout ${escapeHtml(to.kind)}</span>
                        <strong>${to.kind === 'UTBK' ? `Rata-rata: ${to.average}` : `Total: ${to.total}`}</strong>
                      </div>
                      <div class="font-bold mt-sm">${escapeHtml(to.name)}</div>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </div>
          `
            : ''
        }

        <div class="text-xs font-bold text-muted mb-sm">AKTIVITAS BELAJAR (${selectedLogs.length})</div>

        ${
          selectedLogs.length === 0
            ? `
            <div class="empty-state" style="padding:26px 16px;">
              <div class="empty-state-icon">🗓️</div>
              <p class="text-sm" style="margin:0 0 12px;">Belum ada aktivitas belajar tercatat pada tanggal ini.</p>
              <button type="button" class="btn btn-sm btn-soft-primary" id="calEmptyAddBtn">Tambah Aktivitas</button>
            </div>
          `
            : `
            <div class="item-list">
              ${selectedLogs
                .map((log) => {
                  const photoIds = [
                    log.coverPhotoId,
                    ...(log.studyPhotoIds || []),
                    ...(log.notePhotoIds || [])
                  ].filter((id) => id && photosMap[id]);

                  return `
                    <article class="list-card">
                      <div class="list-card-header">
                        <div>
                          <span class="badge badge-success">${escapeHtml(log.subjectIconSnapshot || '📘')} ${escapeHtml(log.subjectNameSnapshot || 'Umum')}</span>
                          <h4 style="margin:8px 0 4px;font-size:0.98rem;">
                            ${escapeHtml(log.bookTitle || log.chapterPages || 'Sesi Belajar')}
                          </h4>
                        </div>
                        <div class="btn-group">
                          <button type="button" class="btn btn-sm btn-outline" data-cal-edit="${log.id}">Edit</button>
                          <button type="button" class="btn btn-sm btn-soft-danger" data-cal-del="${log.id}">Hapus</button>
                        </div>
                      </div>
                      <div class="list-card-meta">
                        <span>⏱️ ${formatHours(log.duration)} Jam</span>
                        <span>✍️ ${log.questionCount || 0} Soal</span>
                        ${log.location ? `<span>📍 ${escapeHtml(log.location)}</span>` : ''}
                      </div>
                      ${log.notes ? `<p class="text-sm text-secondary" style="margin:8px 0 0;">${escapeHtml(log.notes)}</p>` : ''}
                      ${
                        photoIds.length > 0
                          ? `
                          <div class="photo-preview-grid">
                            ${photoIds
                              .map(
                                (pid, idx) => `
                                <div class="photo-thumb" data-cal-photo-log="${log.id}" data-cal-photo-idx="${idx}" title="Klik untuk memperbesar">
                                  <img src="${photosMap[pid].dataUrl}" alt="${escapeHtml(photosMap[pid].name)}" />
                                </div>
                              `
                              )
                              .join('')}
                          </div>
                        `
                          : ''
                      }
                    </article>
                  `;
                })
                .join('')}
            </div>
          `
        }
      </section>
    </div>
  `;

  // Month Navigation
  container.querySelector('#calPrevMonthBtn')?.addEventListener('click', () => {
    calState.month--;
    if (calState.month < 0) {
      calState.month = 11;
      calState.year--;
    }
    renderCalendarPage(container);
  });

  container.querySelector('#calNextMonthBtn')?.addEventListener('click', () => {
    calState.month++;
    if (calState.month > 11) {
      calState.month = 0;
      calState.year++;
    }
    renderCalendarPage(container);
  });

  container.querySelector('#calTodayBtn')?.addEventListener('click', () => {
    const now = new Date();
    calState.year = now.getFullYear();
    calState.month = now.getMonth();
    calState.selectedDate = getLocalDateString(now);
    renderCalendarPage(container);
  });

  // Select Day
  container.querySelectorAll('[data-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      calState.selectedDate = btn.dataset.date;
      const [y, m] = calState.selectedDate.split('-').map(Number);
      calState.year = y;
      calState.month = m - 1;
      renderCalendarPage(container);
    });
  });

  // Open Add Activity Form
  const openAdd = () => openCalendarActivityModal({ defaultDate: calState.selectedDate, onSaved: () => renderCalendarPage(container) });
  container.querySelector('#calQuickAddBtn')?.addEventListener('click', openAdd);
  container.querySelector('#calAddSelectedBtn')?.addEventListener('click', openAdd);
  container.querySelector('#calEmptyAddBtn')?.addEventListener('click', openAdd);

  // Edit Activity
  container.querySelectorAll('[data-cal-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const log = (data.studyLogs || []).find((l) => l.id === btn.dataset.calEdit);
      if (log) {
        openCalendarActivityModal({
          existingLog: log,
          onSaved: () => renderCalendarPage(container)
        });
      }
    });
  });

  // Delete Activity with Mandatory Confirmation Modal (Bagian 4.4)
  container.querySelectorAll('[data-cal-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const confirmed = await confirmDialog({
        title: 'Hapus Data Kalender?',
        message: 'Apakah kamu yakin ingin menghapus aktivitas belajar ini? Data akan dihapus permanen.',
        confirmText: 'Ya, Hapus',
        cancelText: 'Batal',
        danger: true
      });
      if (!confirmed) return;

      try {
        await deleteStudyLog(btn.dataset.calDel);
        showToast('Aktivitas belajar berhasil dihapus.', 'success');
        renderCalendarPage(container);
      } catch {
        showToast('Gagal menghapus aktivitas belajar.', 'error');
      }
    });
  });

  // Photo Gallery Lightbox Zoom/Pan
  container.querySelectorAll('[data-cal-photo-log]').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      const logId = thumb.dataset.calPhotoLog;
      const startIdx = Number(thumb.dataset.calPhotoIdx) || 0;
      const log = selectedLogs.find((l) => l.id === logId);
      if (!log) return;
      const ids = [
        log.coverPhotoId,
        ...(log.studyPhotoIds || []),
        ...(log.notePhotoIds || [])
      ].filter((id) => id && photosMap[id]);
      const galleryPhotos = ids.map((id) => ({
        src: photosMap[id].dataUrl,
        caption: `${log.subjectNameSnapshot || 'Belajar'} — ${photosMap[id].name}`
      }));
      openLightbox(galleryPhotos, startIdx);
    });
  });
}

async function openCalendarActivityModal({ defaultDate, existingLog = null, onSaved }) {
  const subjects = await getSubjects(false);
  const isEdit = Boolean(existingLog);

  // Preserve existing studyPhotoIds (if editing and user adds no new photo, old ones remain!)
  let draftStudyPhotoIds = existingLog ? [...(existingLog.studyPhotoIds || [])] : [];
  let loadedPhotos = await getPhotosMap(draftStudyPhotoIds);

  const subjectOptions = subjects
    .map(
      (s) =>
        `<option value="${escapeHtml(s.id)}" ${existingLog?.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.icon)} ${escapeHtml(s.name)}</option>`
    )
    .join('');

  // Handle case where old log used an archived subject
  const archivedOption =
    existingLog?.subjectId && !subjects.some((s) => s.id === existingLog.subjectId)
      ? `<option value="${escapeHtml(existingLog.subjectId)}" selected>${escapeHtml(existingLog.subjectIconSnapshot || '📘')} ${escapeHtml(existingLog.subjectNameSnapshot)} (Diarsipkan)</option>`
      : '';

  openModal({
    title: isEdit ? 'Edit Aktivitas Kalender' : 'Tambah Aktivitas Belajar',
    size: 'md',
    bodyHtml: `
      <form id="calActivityForm" class="form-grid">
        <div class="form-group">
          <label class="form-label" for="calDateInput">Tanggal *</label>
          <input type="date" id="calDateInput" class="form-input" value="${escapeHtml(existingLog?.date || defaultDate || getLocalDateString())}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="calSubjectSelect">Mata Pelajaran *</label>
          <select id="calSubjectSelect" class="form-select" required>
            <option value="">-- Pilih Mata Pelajaran --</option>
            ${archivedOption}
            ${subjectOptions}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="calDurationInput">Durasi (Jam) *</label>
          <input type="number" step="0.1" min="0" id="calDurationInput" class="form-input" placeholder="Contoh: 1.0" value="${existingLog ? existingLog.duration : ''}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="calQuestionsInput">Jumlah Soal</label>
          <input type="number" min="0" step="1" id="calQuestionsInput" class="form-input" value="${existingLog ? existingLog.questionCount : 0}" />
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="calTitleInput">Judul / Sumber Belajar</label>
          <input type="text" id="calTitleInput" class="form-input" placeholder="Contoh: Latihan Bab 2" value="${escapeHtml(existingLog?.bookTitle || '')}" />
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="calNotesInput">Catatan</label>
          <textarea id="calNotesInput" class="form-textarea" placeholder="Tambahkan catatan pembelajaran atau evaluasi singkat...">${escapeHtml(existingLog?.notes || '')}</textarea>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="calPhotosInput">Foto Kegiatan / Soal (JPG, JPEG, PNG, WebP)</label>
          <div class="photo-upload-box">
            <input type="file" id="calPhotosInput" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple />
            <div class="input-hint" style="margin-top:4px;">Bisa unggah beberapa foto sekaligus. Klik preview untuk memperbesar.</div>
            <div id="calPhotoPreviewGrid" class="photo-preview-grid"></div>
          </div>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="calModalCancelBtn">Batal</button>
      <button type="button" class="btn btn-primary" id="calModalSaveBtn">Simpan Aktivitas</button>
    `,
    onMount: (root) => {
      const previewGrid = root.querySelector('#calPhotoPreviewGrid');
      const fileInput = root.querySelector('#calPhotosInput');

      const renderPreviews = () => {
        if (!draftStudyPhotoIds.length) {
          previewGrid.innerHTML = `<span class="text-xs text-muted">Belum ada foto terpilih.</span>`;
          return;
        }
        previewGrid.innerHTML = draftStudyPhotoIds
          .map((pid, idx) => {
            const p = loadedPhotos[pid];
            if (!p) return '';
            return `
              <div class="photo-thumb" data-preview-idx="${idx}">
                <img src="${p.dataUrl}" alt="${escapeHtml(p.name)}" />
                <button type="button" class="photo-thumb-remove" data-remove-pid="${pid}" title="Hapus foto ini" aria-label="Hapus foto">✕</button>
              </div>
            `;
          })
          .join('');

        previewGrid.querySelectorAll('[data-remove-pid]').forEach((rmBtn) => {
          rmBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const pid = rmBtn.dataset.removePid;
            draftStudyPhotoIds = draftStudyPhotoIds.filter((id) => id !== pid);
            renderPreviews();
          });
        });

        previewGrid.querySelectorAll('.photo-thumb').forEach((thumb) => {
          thumb.addEventListener('click', () => {
            const idx = Number(thumb.dataset.previewIdx) || 0;
            const list = draftStudyPhotoIds
              .map((id) => loadedPhotos[id])
              .filter(Boolean)
              .map((p) => ({ src: p.dataUrl, caption: p.name }));
            openLightbox(list, idx);
          });
        });
      };

      renderPreviews();

      fileInput.addEventListener('change', async () => {
        const added = await validateAndStoreImageFiles(fileInput.files);
        for (const rec of added) {
          loadedPhotos[rec.id] = rec;
          draftStudyPhotoIds.push(rec.id);
        }
        fileInput.value = '';
        renderPreviews();
      });

      root.querySelector('#calModalCancelBtn').addEventListener('click', closeModal);
      root.querySelector('#calModalSaveBtn').addEventListener('click', async () => {
        const dateVal = root.querySelector('#calDateInput').value;
        const subjectId = root.querySelector('#calSubjectSelect').value;
        const durationRaw = root.querySelector('#calDurationInput').value;
        const questionsRaw = root.querySelector('#calQuestionsInput').value;
        const titleVal = root.querySelector('#calTitleInput').value.trim();
        const notesVal = root.querySelector('#calNotesInput').value.trim();

        if (!dateVal) {
          showToast('Tanggal aktivitas harus diisi.', 'warning', 'Validasi Formulir');
          return;
        }
        if (!subjectId) {
          showToast('Pilih mata pelajaran terlebih dahulu.', 'warning', 'Validasi Formulir');
          return;
        }
        const durationNum = Number(durationRaw);
        if (durationRaw === '' || Number.isNaN(durationNum) || durationNum < 0) {
          showToast('Durasi belajar harus berupa angka >= 0.', 'warning', 'Validasi Formulir');
          return;
        }
        const questionNum = parseInt(questionsRaw || '0', 10);
        if (Number.isNaN(questionNum) || questionNum < 0) {
          showToast('Jumlah soal tidak boleh negatif.', 'warning', 'Validasi Formulir');
          return;
        }

        const saveBtn = root.querySelector('#calModalSaveBtn');
        saveBtn.disabled = true;
        saveBtn.textContent = 'Menyimpan...';

        try {
          await saveStudyLog({
            id: existingLog?.id,
            date: dateVal,
            subjectId,
            duration: durationNum,
            questionCount: questionNum,
            bookTitle: titleVal,
            notes: notesVal,
            studyPhotoIds: draftStudyPhotoIds,
            source: existingLog?.source || 'calendar'
          });

          calState.selectedDate = dateVal;
          const [y, m] = dateVal.split('-').map(Number);
          calState.year = y;
          calState.month = m - 1;

          closeModal();
          showToast(
            isEdit ? 'Aktivitas kalender berhasil diperbarui!' : 'Aktivitas kalender berhasil disimpan!',
            'success'
          );
          if (typeof onSaved === 'function') await onSaved();
          await checkAndNotifyAchievements();
        } catch (err) {
          console.error(err);
          saveBtn.disabled = false;
          saveBtn.textContent = 'Simpan Aktivitas';
          showToast('Gagal menyimpan aktivitas belajar.', 'error');
        }
      });
    }
  });
}
