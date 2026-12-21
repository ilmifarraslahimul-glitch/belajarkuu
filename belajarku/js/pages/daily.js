/**
 * BELAJARKU 5.0.0 — Halaman Belajar Harian
 * Complete 11-field study log form (cover photo, study photos, note photos),
 * full searchable/filterable/sortable history, detail modal, edit & delete.
 */

import {
  deleteStudyLog,
  getLocalDateString,
  getPhotosMap,
  getStudyLogs,
  getSubjects,
  saveStudyLog
} from '../db.js';
import { formatHours } from '../stats.js';
import {
  checkAndNotifyAchievements,
  closeModal,
  confirmDialog,
  escapeHtml,
  formatDateIndo,
  openLightbox,
  openModal,
  showToast,
  validateAndStoreImageFiles
} from '../ui.js';

let dailyFilters = {
  search: '',
  date: '',
  subjectId: '',
  sort: 'newest'
};

let editingLogId = null;

export async function renderDailyPage(container) {
  const [subjects, logs] = await Promise.all([
    getSubjects(false),
    getStudyLogs()
  ]);

  const editingLog = editingLogId ? logs.find((l) => l.id === editingLogId) : null;
  if (editingLogId && !editingLog) editingLogId = null;

  // Draft photo state for the form
  let draftCoverPhotoId = editingLog?.coverPhotoId || null;
  let draftStudyPhotoIds = editingLog ? [...(editingLog.studyPhotoIds || [])] : [];
  let draftNotePhotoIds = editingLog ? [...(editingLog.notePhotoIds || [])] : [];

  // Collect all photo IDs needed for form + history
  const allPhotoIds = new Set();
  if (draftCoverPhotoId) allPhotoIds.add(draftCoverPhotoId);
  draftStudyPhotoIds.forEach((id) => allPhotoIds.add(id));
  draftNotePhotoIds.forEach((id) => allPhotoIds.add(id));
  for (const log of logs) {
    if (log.coverPhotoId) allPhotoIds.add(log.coverPhotoId);
    (log.studyPhotoIds || []).forEach((id) => allPhotoIds.add(id));
    (log.notePhotoIds || []).forEach((id) => allPhotoIds.add(id));
  }
  const photosMap = await getPhotosMap([...allPhotoIds]);

  const subjectOptionsHtml = subjects
    .map(
      (s) =>
        `<option value="${escapeHtml(s.id)}" ${editingLog?.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.icon)} ${escapeHtml(s.name)}</option>`
    )
    .join('');

  const archivedEditOption =
    editingLog?.subjectId && !subjects.some((s) => s.id === editingLog.subjectId)
      ? `<option value="${escapeHtml(editingLog.subjectId)}" selected>${escapeHtml(editingLog.subjectIconSnapshot || '📘')} ${escapeHtml(editingLog.subjectNameSnapshot)} (Diarsipkan)</option>`
      : '';

  // Unique subjects appearing in logs for filter dropdown
  const filterSubjectsMap = new Map();
  subjects.forEach((s) => filterSubjectsMap.set(s.id, `${s.icon} ${s.name}`));
  logs.forEach((l) => {
    if (l.subjectId && !filterSubjectsMap.has(l.subjectId)) {
      filterSubjectsMap.set(l.subjectId, `${l.subjectIconSnapshot || '📘'} ${l.subjectNameSnapshot}`);
    }
  });

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h2 class="page-title">Belajar Harian</h2>
        <p class="page-desc">Catat setiap sesi belajar, buku yang dituntaskan, serta dokumentasi soal dan catatanmu.</p>
      </div>
    </div>

    <!-- Form Catatan Belajar Harian -->
    <section class="card mb-md" id="dailyFormCard" aria-label="Form Catatan Belajar Harian">
      <div class="card-header">
        <div>
          <h3 class="card-title">${editingLog ? '✏️ Edit Catatan Belajar Harian' : '📝 Form Catatan Belajar Harian'}</h3>
          <p class="card-subtitle">Semua data tersimpan otomatis di database lokal dan langsung memperbarui Beranda, Kalender, & Progress.</p>
        </div>
        ${
          editingLog
            ? `<button type="button" class="btn btn-sm btn-secondary" id="dailyCancelEditBtn">Batal Edit</button>`
            : ''
        }
      </div>

      <form id="dailyStudyForm" class="form-grid">
        <div class="form-group">
          <label class="form-label" for="dailyDate">1. Tanggal *</label>
          <input type="date" id="dailyDate" class="form-input" value="${escapeHtml(editingLog?.date || getLocalDateString())}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="dailyDuration">2. Durasi Belajar (Jam) *</label>
          <input type="number" step="0.1" min="0" id="dailyDuration" class="form-input" placeholder="Contoh: 1.5" value="${editingLog ? editingLog.duration : ''}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="dailyLocation">3. Lokasi Belajar</label>
          <input type="text" id="dailyLocation" class="form-input" placeholder="Rumah / Perpustakaan" value="${escapeHtml(editingLog?.location || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="dailySubject">4. Mata Pelajaran / Subtes *</label>
          <select id="dailySubject" class="form-select" required>
            <option value="">-- Pilih Mata Pelajaran --</option>
            ${archivedEditOption}
            ${subjectOptionsHtml}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="dailyQuestions">5. Jumlah Soal Dikerjakan</label>
          <input type="number" min="0" step="1" id="dailyQuestions" class="form-input" value="${editingLog ? editingLog.questionCount : 0}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="dailyBookTitle">6. Judul Buku / Sumber Belajar</label>
          <input type="text" id="dailyBookTitle" class="form-input" placeholder="Nama buku atau modul" value="${escapeHtml(editingLog?.bookTitle || '')}" />
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="dailyChapter">7. Halaman / Bab Dituntaskan</label>
          <input type="text" id="dailyChapter" class="form-input" placeholder="Hal 12–30 / Bab 3" value="${escapeHtml(editingLog?.chapterPages || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="dailyCoverInput">8. Foto Sampul Buku</label>
          <div class="photo-upload-box">
            <input type="file" id="dailyCoverInput" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" />
            <div id="dailyCoverPreview" class="photo-preview-grid"></div>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="dailyStudyPhotosInput">9. Foto Belajar (Multiple)</label>
          <div class="photo-upload-box">
            <input type="file" id="dailyStudyPhotosInput" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple />
            <div id="dailyStudyPhotosPreview" class="photo-preview-grid"></div>
          </div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="dailyNotePhotosInput">10. Foto Soal / Catatan (Multiple)</label>
          <div class="photo-upload-box">
            <input type="file" id="dailyNotePhotosInput" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple />
            <div id="dailyNotePhotosPreview" class="photo-preview-grid"></div>
          </div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="dailyNotes">11. Catatan Tambahan & Evaluasi</label>
          <textarea id="dailyNotes" class="form-textarea" placeholder="Catat materi yang sudah dikuasai, kendala, atau rencana review berikutnya...">${escapeHtml(editingLog?.notes || '')}</textarea>
        </div>

        <div class="form-group full-width">
          <div class="btn-group">
            <button type="submit" class="btn btn-primary btn-lg" id="dailySubmitBtn">
              ${editingLog ? '💾 Simpan Perubahan Log' : '💾 Simpan Log Belajar'}
            </button>
            ${
              editingLog
                ? `<button type="button" class="btn btn-secondary btn-lg" id="dailyCancelEditBtn2">Batal</button>`
                : ''
            }
          </div>
        </div>
      </form>
    </section>

    <!-- Riwayat Belajar -->
    <section class="card" aria-label="Riwayat Belajar">
      <div class="card-header">
        <div>
          <h3 class="card-title">📚 Riwayat Belajar (${logs.length})</h3>
          <p class="card-subtitle">Cari, filter, lihat detail dokumentasi, edit, atau hapus catatan belajar.</p>
        </div>
      </div>

      <div class="filter-bar">
        <input type="search" id="dailyFilterSearch" class="form-input" placeholder="Cari judul buku, bab, lokasi, atau catatan..." value="${escapeHtml(dailyFilters.search)}" />
        <input type="date" id="dailyFilterDate" class="form-input" value="${escapeHtml(dailyFilters.date)}" title="Filter berdasarkan tanggal" />
        <select id="dailyFilterSubject" class="form-select" title="Filter berdasarkan mata pelajaran">
          <option value="">Semua Mata Pelajaran</option>
          ${[...filterSubjectsMap.entries()]
            .map(
              ([id, label]) =>
                `<option value="${escapeHtml(id)}" ${dailyFilters.subjectId === id ? 'selected' : ''}>${escapeHtml(label)}</option>`
            )
            .join('')}
        </select>
        <select id="dailyFilterSort" class="form-select" title="Urutkan">
          <option value="newest" ${dailyFilters.sort === 'newest' ? 'selected' : ''}>Urutkan: Terbaru</option>
          <option value="oldest" ${dailyFilters.sort === 'oldest' ? 'selected' : ''}>Urutkan: Terlama</option>
        </select>
      </div>

      <div id="dailyHistoryList"></div>
    </section>
  `;

  // --- Photo Preview Helpers ---
  const renderPhotoSlot = (containerEl, photoIds, onRemove, emptyText) => {
    const validIds = photoIds.filter((id) => id && photosMap[id]);
    if (!validIds.length) {
      containerEl.innerHTML = `<span class="text-xs text-muted">${escapeHtml(emptyText)}</span>`;
      return;
    }
    containerEl.innerHTML = validIds
      .map(
        (pid, idx) => `
        <div class="photo-thumb" data-slot-idx="${idx}">
          <img src="${photosMap[pid].dataUrl}" alt="${escapeHtml(photosMap[pid].name)}" />
          <button type="button" class="photo-thumb-remove" data-rm-id="${pid}" aria-label="Hapus foto">✕</button>
        </div>
      `
      )
      .join('');

    containerEl.querySelectorAll('[data-rm-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onRemove(btn.dataset.rmId);
      });
    });

    containerEl.querySelectorAll('.photo-thumb').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const idx = Number(thumb.dataset.slotIdx) || 0;
        openLightbox(
          validIds.map((id) => ({ src: photosMap[id].dataUrl, caption: photosMap[id].name })),
          idx
        );
      });
    });
  };

  const coverPreviewEl = container.querySelector('#dailyCoverPreview');
  const studyPreviewEl = container.querySelector('#dailyStudyPhotosPreview');
  const notePreviewEl = container.querySelector('#dailyNotePhotosPreview');

  const refreshAllFormPreviews = () => {
    renderPhotoSlot(
      coverPreviewEl,
      draftCoverPhotoId ? [draftCoverPhotoId] : [],
      () => {
        draftCoverPhotoId = null;
        refreshAllFormPreviews();
      },
      'Belum ada foto sampul.'
    );
    renderPhotoSlot(
      studyPreviewEl,
      draftStudyPhotoIds,
      (pid) => {
        draftStudyPhotoIds = draftStudyPhotoIds.filter((id) => id !== pid);
        refreshAllFormPreviews();
      },
      'Belum ada foto belajar.'
    );
    renderPhotoSlot(
      notePreviewEl,
      draftNotePhotoIds,
      (pid) => {
        draftNotePhotoIds = draftNotePhotoIds.filter((id) => id !== pid);
        refreshAllFormPreviews();
      },
      'Belum ada foto soal/catatan.'
    );
  };

  refreshAllFormPreviews();

  container.querySelector('#dailyCoverInput').addEventListener('change', async (e) => {
    const res = await validateAndStoreImageFiles(e.target.files, 1);
    if (res.length) {
      photosMap[res[0].id] = res[0];
      draftCoverPhotoId = res[0].id;
      refreshAllFormPreviews();
    }
    e.target.value = '';
  });

  container.querySelector('#dailyStudyPhotosInput').addEventListener('change', async (e) => {
    const res = await validateAndStoreImageFiles(e.target.files, 10);
    for (const p of res) {
      photosMap[p.id] = p;
      draftStudyPhotoIds.push(p.id);
    }
    e.target.value = '';
    refreshAllFormPreviews();
  });

  container.querySelector('#dailyNotePhotosInput').addEventListener('change', async (e) => {
    const res = await validateAndStoreImageFiles(e.target.files, 10);
    for (const p of res) {
      photosMap[p.id] = p;
      draftNotePhotoIds.push(p.id);
    }
    e.target.value = '';
    refreshAllFormPreviews();
  });

  // --- Cancel Edit ---
  const cancelEdit = () => {
    editingLogId = null;
    renderDailyPage(container);
  };
  container.querySelector('#dailyCancelEditBtn')?.addEventListener('click', cancelEdit);
  container.querySelector('#dailyCancelEditBtn2')?.addEventListener('click', cancelEdit);

  // --- Form Submit ---
  container.querySelector('#dailyStudyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const dateVal = container.querySelector('#dailyDate').value;
    const durationRaw = container.querySelector('#dailyDuration').value;
    const locationVal = container.querySelector('#dailyLocation').value.trim();
    const subjectId = container.querySelector('#dailySubject').value;
    const questionsRaw = container.querySelector('#dailyQuestions').value;
    const bookTitle = container.querySelector('#dailyBookTitle').value.trim();
    const chapterPages = container.querySelector('#dailyChapter').value.trim();
    const notes = container.querySelector('#dailyNotes').value.trim();

    if (!dateVal) {
      showToast('Tanggal belajar wajib diisi.', 'warning', 'Validasi Formulir');
      return;
    }
    if (!subjectId) {
      showToast('Pilih Mata Pelajaran / Subtes terlebih dahulu.', 'warning', 'Validasi Formulir');
      return;
    }
    const duration = Number(durationRaw);
    if (durationRaw === '' || Number.isNaN(duration) || duration < 0) {
      showToast('Durasi belajar harus berupa angka >= 0.', 'warning', 'Validasi Formulir');
      return;
    }
    const questionCount = parseInt(questionsRaw || '0', 10);
    if (Number.isNaN(questionCount) || questionCount < 0) {
      showToast('Jumlah soal dikerjakan tidak boleh negatif.', 'warning', 'Validasi Formulir');
      return;
    }

    const submitBtn = container.querySelector('#dailySubmitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Menyimpan...';

    try {
      await saveStudyLog({
        id: editingLog?.id,
        date: dateVal,
        duration,
        location: locationVal,
        subjectId,
        questionCount,
        bookTitle,
        chapterPages,
        notes,
        coverPhotoId: draftCoverPhotoId,
        studyPhotoIds: draftStudyPhotoIds,
        notePhotoIds: draftNotePhotoIds,
        source: editingLog?.source || 'daily'
      });

      const wasEdit = Boolean(editingLog);
      editingLogId = null;
      showToast(
        wasEdit ? 'Catatan belajar berhasil diperbarui!' : 'Catatan belajar harian berhasil disimpan!',
        'success'
      );
      await renderDailyPage(container);
      await checkAndNotifyAchievements();
    } catch (err) {
      console.error(err);
      submitBtn.disabled = false;
      submitBtn.textContent = editingLog ? '💾 Simpan Perubahan Log' : '💾 Simpan Log Belajar';
      showToast('Gagal menyimpan log belajar ke database lokal.', 'error');
    }
  });

  // --- History Rendering & Filtering ---
  const historyListEl = container.querySelector('#dailyHistoryList');

  const renderHistoryList = () => {
    let filtered = [...logs];
    const q = dailyFilters.search.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter((l) =>
        [l.subjectNameSnapshot, l.bookTitle, l.chapterPages, l.location, l.notes]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(q))
      );
    }
    if (dailyFilters.date) {
      filtered = filtered.filter((l) => l.date === dailyFilters.date);
    }
    if (dailyFilters.subjectId) {
      filtered = filtered.filter((l) => l.subjectId === dailyFilters.subjectId);
    }
    filtered.sort((a, b) => {
      const cmp = (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || '');
      return dailyFilters.sort === 'oldest' ? cmp : -cmp;
    });

    if (filtered.length === 0) {
      historyListEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📖</div>
          <p style="margin:0;">${logs.length === 0 ? 'Belum ada catatan belajar tersimpan.' : 'Tidak ada catatan belajar yang cocok dengan filter.'}</p>
        </div>
      `;
      return;
    }

    historyListEl.innerHTML = `
      <div class="item-list">
        ${filtered
          .map((log) => {
            const allLogPhotos = [
              log.coverPhotoId,
              ...(log.studyPhotoIds || []),
              ...(log.notePhotoIds || [])
            ].filter((id) => id && photosMap[id]);

            return `
              <article class="list-card">
                <div class="list-card-header">
                  <div>
                    <div class="flex flex-wrap items-center gap-xs">
                      <span class="badge badge-primary">${escapeHtml(log.subjectIconSnapshot || '📘')} ${escapeHtml(log.subjectNameSnapshot || 'Umum')}</span>
                      <span class="badge badge-neutral">📅 ${escapeHtml(formatDateIndo(log.date))}</span>
                    </div>
                    <h4 style="margin:8px 0 4px;font-size:1.02rem;">
                      ${escapeHtml(log.bookTitle || log.chapterPages || 'Sesi Belajar Harian')}
                    </h4>
                  </div>
                  <div class="btn-group">
                    <button type="button" class="btn btn-sm btn-soft-primary" data-log-detail="${log.id}">Detail</button>
                    <button type="button" class="btn btn-sm btn-outline" data-log-edit="${log.id}">Edit</button>
                    <button type="button" class="btn btn-sm btn-soft-danger" data-log-del="${log.id}">Hapus</button>
                  </div>
                </div>

                <div class="list-card-meta">
                  <span>⏱️ ${formatHours(log.duration)} Jam</span>
                  <span>✍️ ${log.questionCount || 0} Soal</span>
                  ${log.location ? `<span>📍 ${escapeHtml(log.location)}</span>` : ''}
                  ${log.chapterPages ? `<span>📖 ${escapeHtml(log.chapterPages)}</span>` : ''}
                  ${allLogPhotos.length ? `<span>🖼️ ${allLogPhotos.length} Foto</span>` : ''}
                </div>

                ${log.notes ? `<p class="text-sm text-secondary" style="margin:8px 0 0;">${escapeHtml(log.notes)}</p>` : ''}

                ${
                  allLogPhotos.length > 0
                    ? `
                    <div class="photo-preview-grid">
                      ${allLogPhotos
                        .slice(0, 6)
                        .map(
                          (pid, idx) => `
                          <div class="photo-thumb" data-hist-photo-log="${log.id}" data-hist-photo-idx="${idx}">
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
    `;

    // Bind history actions
    historyListEl.querySelectorAll('[data-log-detail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const log = logs.find((l) => l.id === btn.dataset.logDetail);
        if (log) openDailyDetailModal(log, photosMap);
      });
    });

    historyListEl.querySelectorAll('[data-log-edit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        editingLogId = btn.dataset.logEdit;
        await renderDailyPage(container);
        container.querySelector('#dailyFormCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    historyListEl.querySelectorAll('[data-log-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Konfirmasi Penghapusan Data',
          message: 'Apakah kamu yakin ingin menghapus catatan belajar ini? Statistik dan kalender akan otomatis diperbarui.',
          confirmText: 'Ya, Hapus',
          cancelText: 'Batal',
          danger: true
        });
        if (!ok) return;

        try {
          await deleteStudyLog(btn.dataset.logDel);
          if (editingLogId === btn.dataset.logDel) editingLogId = null;
          showToast('Catatan belajar berhasil dihapus.', 'success');
          await renderDailyPage(container);
        } catch {
          showToast('Gagal menghapus catatan belajar.', 'error');
        }
      });
    });

    historyListEl.querySelectorAll('[data-hist-photo-log]').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const log = logs.find((l) => l.id === thumb.dataset.histPhotoLog);
        if (!log) return;
        const ids = [log.coverPhotoId, ...(log.studyPhotoIds || []), ...(log.notePhotoIds || [])].filter(
          (id) => id && photosMap[id]
        );
        openLightbox(
          ids.map((id) => ({ src: photosMap[id].dataUrl, caption: `${log.subjectNameSnapshot} — ${photosMap[id].name}` })),
          Number(thumb.dataset.histPhotoIdx) || 0
        );
      });
    });
  };

  renderHistoryList();

  container.querySelector('#dailyFilterSearch').addEventListener('input', (e) => {
    dailyFilters.search = e.target.value;
    renderHistoryList();
  });
  container.querySelector('#dailyFilterDate').addEventListener('change', (e) => {
    dailyFilters.date = e.target.value;
    renderHistoryList();
  });
  container.querySelector('#dailyFilterSubject').addEventListener('change', (e) => {
    dailyFilters.subjectId = e.target.value;
    renderHistoryList();
  });
  container.querySelector('#dailyFilterSort').addEventListener('change', (e) => {
    dailyFilters.sort = e.target.value;
    renderHistoryList();
  });
}

function openDailyDetailModal(log, photosMap) {
  const cover = log.coverPhotoId && photosMap[log.coverPhotoId] ? [photosMap[log.coverPhotoId]] : [];
  const study = (log.studyPhotoIds || []).map((id) => photosMap[id]).filter(Boolean);
  const notes = (log.notePhotoIds || []).map((id) => photosMap[id]).filter(Boolean);
  const allGallery = [...cover, ...study, ...notes];

  const renderGroup = (title, items, offset) => {
    if (!items.length) return '';
    return `
      <div class="mt-md">
        <div class="text-xs font-bold text-muted mb-sm">${escapeHtml(title)}</div>
        <div class="photo-preview-grid">
          ${items
            .map(
              (p, i) => `
              <div class="photo-thumb" data-det-lb-idx="${offset + i}">
                <img src="${p.dataUrl}" alt="${escapeHtml(p.name)}" />
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;
  };

  openModal({
    title: 'Detail Catatan Belajar',
    size: 'lg',
    bodyHtml: `
      <div class="flex flex-wrap gap-xs mb-md">
        <span class="badge badge-primary">${escapeHtml(log.subjectIconSnapshot || '📘')} ${escapeHtml(log.subjectNameSnapshot)}</span>
        <span class="badge badge-neutral">📅 ${escapeHtml(formatDateIndo(log.date))}</span>
        <span class="badge badge-success">⏱️ ${formatHours(log.duration)} Jam</span>
        <span class="badge badge-info">✍️ ${log.questionCount || 0} Soal</span>
      </div>

      <div class="grid-2" style="gap:10px;">
        <div class="list-card">
          <div class="text-xs text-muted">Lokasi Belajar</div>
          <div class="font-bold">${escapeHtml(log.location || '-')}</div>
        </div>
        <div class="list-card">
          <div class="text-xs text-muted">Judul Buku / Sumber Belajar</div>
          <div class="font-bold">${escapeHtml(log.bookTitle || '-')}</div>
        </div>
        <div class="list-card" style="grid-column:1 / -1;">
          <div class="text-xs text-muted">Halaman / Bab Dituntaskan</div>
          <div class="font-bold">${escapeHtml(log.chapterPages || '-')}</div>
        </div>
        <div class="list-card" style="grid-column:1 / -1;">
          <div class="text-xs text-muted">Catatan Tambahan & Evaluasi</div>
          <div style="white-space:pre-wrap;">${escapeHtml(log.notes || 'Tidak ada catatan tambahan.')}</div>
        </div>
      </div>

      ${renderGroup('Foto Sampul Buku', cover, 0)}
      ${renderGroup('Foto Belajar', study, cover.length)}
      ${renderGroup('Foto Soal / Catatan', notes, cover.length + study.length)}
    `,
    footerHtml: `<button type="button" class="btn btn-primary" id="dailyDetailCloseBtn">Tutup</button>`,
    onMount: (root) => {
      root.querySelector('#dailyDetailCloseBtn').addEventListener('click', closeModal);
      root.querySelectorAll('[data-det-lb-idx]').forEach((el) => {
        el.addEventListener('click', () => {
          openLightbox(
            allGallery.map((p) => ({ src: p.dataUrl, caption: p.name })),
            Number(el.dataset.detLbIdx) || 0
          );
        });
      });
    }
  });
}
