/**
 * BELAJARKU 5.0.0 — Halaman Bank Kesalahan
 * Record question mistakes & solutions, manage error cause categories,
 * searchable/filterable list, and automated weakness ranking + charts.
 */

import {
  deleteMistake,
  deleteMistakeCause,
  getLocalDateString,
  getMistakeCauses,
  getMistakes,
  getSubjects,
  saveMistake,
  saveMistakeCause
} from '../db.js';
import { computeMistakeAnalysis } from '../stats.js';
import {
  checkAndNotifyAchievements,
  closeModal,
  confirmDialog,
  escapeHtml,
  formatDateIndo,
  openModal,
  showToast
} from '../ui.js';

let mistakeFilters = {
  search: '',
  subjectId: '',
  cause: ''
};

let editingMistakeId = null;
let causeChartInstance = null;
let trendChartInstance = null;

function destroyMistakeCharts() {
  if (causeChartInstance) {
    causeChartInstance.destroy();
    causeChartInstance = null;
  }
  if (trendChartInstance) {
    trendChartInstance.destroy();
    trendChartInstance = null;
  }
}

export async function renderMistakesPage(container) {
  destroyMistakeCharts();

  const [subjects, causes, mistakes] = await Promise.all([
    getSubjects(false),
    getMistakeCauses(),
    getMistakes()
  ]);

  const editingItem = editingMistakeId ? mistakes.find((m) => m.id === editingMistakeId) : null;
  if (editingMistakeId && !editingItem) editingMistakeId = null;

  const analysis = computeMistakeAnalysis(mistakes);

  const subjectOptions = subjects
    .map(
      (s) =>
        `<option value="${escapeHtml(s.id)}" ${editingItem?.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.icon)} ${escapeHtml(s.name)}</option>`
    )
    .join('');

  const archivedOption =
    editingItem?.subjectId && !subjects.some((s) => s.id === editingItem.subjectId)
      ? `<option value="${escapeHtml(editingItem.subjectId)}" selected>${escapeHtml(editingItem.subjectIconSnapshot || '📘')} ${escapeHtml(editingItem.subjectNameSnapshot)} (Diarsipkan)</option>`
      : '';

  const causeOptions = causes
    .map(
      (c) =>
        `<option value="${escapeHtml(c.name)}" ${editingItem?.cause === c.name ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
    )
    .join('');

  // Build subject filter options including historical snapshots
  const filterSubjectsMap = new Map();
  subjects.forEach((s) => filterSubjectsMap.set(s.id, `${s.icon} ${s.name}`));
  mistakes.forEach((m) => {
    if (m.subjectId && !filterSubjectsMap.has(m.subjectId)) {
      filterSubjectsMap.set(m.subjectId, `${m.subjectIconSnapshot || '📘'} ${m.subjectNameSnapshot}`);
    }
  });

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h2 class="page-title">Bank Kesalahan</h2>
        <p class="page-desc">Catat soal yang sering salah beserta solusi cepatnya agar kesalahan yang sama tidak terulang saat UTBK.</p>
      </div>
      <button type="button" class="btn btn-outline" id="manageCausesBtn">⚙️ Kelola Kategori Penyebab</button>
    </div>

    <!-- Form Catat Kesalahan Soal -->
    <section class="card mb-md" id="mistakeFormCard" aria-label="Form Catat Kesalahan Soal">
      <div class="card-header">
        <div>
          <h3 class="card-title">${editingItem ? '✏️ Edit Catatan Kesalahan' : '⚠️ Catat Kesalahan Soal'}</h3>
          <p class="card-subtitle">Evaluasi akar kesalahan dan catat rumus/strategi penyelesaian yang benar.</p>
        </div>
        ${
          editingItem
            ? `<button type="button" class="btn btn-sm btn-secondary" id="mistakeCancelEditBtn">Batal Edit</button>`
            : ''
        }
      </div>

      <form id="mistakeForm" class="form-grid">
        <div class="form-group">
          <label class="form-label" for="mistakeSubject">Subtes / Mapel *</label>
          <select id="mistakeSubject" class="form-select" required>
            <option value="">-- Pilih Subtes / Mapel --</option>
            ${archivedOption}
            ${subjectOptions}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="mistakeTopic">Topik / Materi Soal *</label>
          <input type="text" id="mistakeTopic" class="form-input" placeholder="Silogisme / Trik Geometri" value="${escapeHtml(editingItem?.topic || '')}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="mistakeCause">Penyebab Salah *</label>
          <select id="mistakeCause" class="form-select" required>
            ${causeOptions}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="mistakeDate">Tanggal Pencatatan *</label>
          <input type="date" id="mistakeDate" class="form-input" value="${escapeHtml(editingItem?.date || getLocalDateString())}" required />
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="mistakeSummary">Ringkasan Soal *</label>
          <textarea id="mistakeSummary" class="form-textarea" placeholder="Catat inti soal atau bagian yang membuat kamu keliru..." required>${escapeHtml(editingItem?.summary || '')}</textarea>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="mistakeSolution">Penyelesaian / Solusi *</label>
          <textarea id="mistakeSolution" class="form-textarea" placeholder="Cara cepat atau rumus yang benar" required>${escapeHtml(editingItem?.solution || '')}</textarea>
        </div>

        <div class="form-group full-width">
          <div class="btn-group">
            <button type="submit" class="btn btn-primary btn-lg" id="mistakeSubmitBtn">
              ${editingItem ? '💾 Simpan Perubahan' : '💾 Simpan ke Bank Salah'}
            </button>
            ${
              editingItem
                ? `<button type="button" class="btn btn-secondary btn-lg" id="mistakeCancelEditBtn2">Batal</button>`
                : ''
            }
          </div>
        </div>
      </form>
    </section>

    <!-- Analisis Kelemahan -->
    <section class="card mb-md" aria-label="Analisis Kelemahan Bank Kesalahan">
      <div class="card-header">
        <div>
          <h3 class="card-title">🎯 Topik Paling Sering Salah (Peringkat Kelemahan)</h3>
          <p class="card-subtitle">Dihitung otomatis dari ${analysis.total} catatan kesalahan yang tersimpan</p>
        </div>
      </div>

      ${
        analysis.total === 0
          ? `
          <div class="empty-state" style="padding:26px 16px;">
            <div class="empty-state-icon">📊</div>
            <p style="margin:0;">Belum ada data kesalahan untuk dianalisis. Catat kesalahan pertama kamu di atas.</p>
          </div>
        `
          : `
          <div class="grid-3 mb-md">
            <div class="list-card">
              <div class="text-xs text-muted">Mapel Terbanyak Salah</div>
              <div class="font-bold mt-sm">${escapeHtml(analysis.topSubject?.icon || '📘')} ${escapeHtml(analysis.topSubject?.label || '-')}</div>
              <div class="text-xs text-danger font-bold">${analysis.topSubject?.count || 0} kesalahan</div>
            </div>
            <div class="list-card">
              <div class="text-xs text-muted">Topik Paling Sering Salah</div>
              <div class="font-bold mt-sm">${escapeHtml(analysis.topTopic?.topic || '-')}</div>
              <div class="text-xs text-warning font-bold">${escapeHtml(analysis.topTopic?.subject || '')} (${analysis.topTopic?.count || 0}x)</div>
            </div>
            <div class="list-card">
              <div class="text-xs text-muted">Penyebab Paling Dominan</div>
              <div class="font-bold mt-sm">${escapeHtml(analysis.topCause?.cause || '-')}</div>
              <div class="text-xs text-primary font-bold">${analysis.topCause?.count || 0} kasus</div>
            </div>
          </div>

          <div class="grid-2 mb-md">
            <div>
              <h4 class="section-title">Peringkat Topik & Mapel</h4>
              ${analysis.topicRanking
                .slice(0, 6)
                .map((item) => {
                  const maxCount = analysis.topicRanking[0].count || 1;
                  const pct = Math.round((item.count / maxCount) * 100);
                  return `
                    <div class="rank-item">
                      <div class="flex-between text-sm">
                        <span><strong>${escapeHtml(item.topic)}</strong> <span class="text-xs text-muted">(${escapeHtml(item.subject)})</span></span>
                        <span class="font-bold text-danger">${item.count}x</span>
                      </div>
                      <div class="rank-bar-bg">
                        <div class="rank-bar-fill" style="width:${pct}%"></div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>

            <div>
              <h4 class="section-title">Peringkat Mata Pelajaran</h4>
              ${analysis.subjectRanking
                .slice(0, 6)
                .map((item) => {
                  const maxCount = analysis.subjectRanking[0].count || 1;
                  const pct = Math.round((item.count / maxCount) * 100);
                  return `
                    <div class="rank-item">
                      <div class="flex-between text-sm">
                        <span>${escapeHtml(item.icon)} <strong>${escapeHtml(item.label)}</strong></span>
                        <span class="font-bold">${item.count} soal</span>
                      </div>
                      <div class="rank-bar-bg">
                        <div class="rank-bar-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--primary),var(--purple));"></div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="grid-2">
            <div class="list-card">
              <h4 class="section-title">Kesalahan Berdasarkan Penyebab</h4>
              <div class="chart-canvas-wrap" style="min-height:230px;">
                <canvas id="mistakeCauseChart"></canvas>
              </div>
            </div>
            <div class="list-card">
              <h4 class="section-title">Frekuensi Kesalahan Dari Waktu ke Waktu</h4>
              <div class="chart-canvas-wrap" style="min-height:230px;">
                <canvas id="mistakeTrendChart"></canvas>
              </div>
            </div>
          </div>
        `
      }
    </section>

    <!-- Daftar Kesalahan Dicatat -->
    <section class="card" aria-label="Daftar Kesalahan Dicatat">
      <div class="card-header">
        <div>
          <h3 class="card-title">📋 Daftar Kesalahan Dicatat (${mistakes.length})</h3>
          <p class="card-subtitle">Tinjau kembali soal sulit untuk mematangkan persiapan UTBK.</p>
        </div>
      </div>

      <div class="filter-bar">
        <input type="search" id="mistakeFilterSearch" class="form-input" placeholder="Cari topik, ringkasan soal, atau solusi..." value="${escapeHtml(mistakeFilters.search)}" />
        <select id="mistakeFilterSubject" class="form-select">
          <option value="">Semua Subtes / Mapel</option>
          ${[...filterSubjectsMap.entries()]
            .map(
              ([id, label]) =>
                `<option value="${escapeHtml(id)}" ${mistakeFilters.subjectId === id ? 'selected' : ''}>${escapeHtml(label)}</option>`
            )
            .join('')}
        </select>
        <select id="mistakeFilterCause" class="form-select">
          <option value="">Semua Penyebab</option>
          ${causes
            .map(
              (c) =>
                `<option value="${escapeHtml(c.name)}" ${mistakeFilters.cause === c.name ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
            )
            .join('')}
        </select>
      </div>

      <div id="mistakesListSlot"></div>
    </section>
  `;

  // Render charts if there is data
  if (analysis.total > 0) {
    renderMistakeCharts(container, analysis);
  }

  // Cancel edit
  const cancelEdit = () => {
    editingMistakeId = null;
    renderMistakesPage(container);
  };
  container.querySelector('#mistakeCancelEditBtn')?.addEventListener('click', cancelEdit);
  container.querySelector('#mistakeCancelEditBtn2')?.addEventListener('click', cancelEdit);

  // Manage Causes Modal
  container.querySelector('#manageCausesBtn').addEventListener('click', () => {
    openManageCausesModal(() => renderMistakesPage(container));
  });

  // Submit Form
  container.querySelector('#mistakeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const subjectId = container.querySelector('#mistakeSubject').value;
    const topic = container.querySelector('#mistakeTopic').value.trim();
    const cause = container.querySelector('#mistakeCause').value;
    const date = container.querySelector('#mistakeDate').value;
    const summary = container.querySelector('#mistakeSummary').value.trim();
    const solution = container.querySelector('#mistakeSolution').value.trim();

    if (!subjectId || !topic || !summary || !solution || !date) {
      showToast('Lengkapi semua kolom wajib terlebih dahulu.', 'warning', 'Validasi Formulir');
      return;
    }

    try {
      await saveMistake({
        id: editingItem?.id,
        subjectId,
        topic,
        cause,
        date,
        summary,
        solution
      });
      const wasEdit = Boolean(editingItem);
      editingMistakeId = null;
      showToast(
        wasEdit ? 'Catatan kesalahan berhasil diperbarui!' : 'Kesalahan soal berhasil disimpan ke Bank Salah!',
        'success'
      );
      await renderMistakesPage(container);
      await checkAndNotifyAchievements();
    } catch (err) {
      console.error(err);
      showToast('Gagal menyimpan catatan kesalahan.', 'error');
    }
  });

  // Filtered List Renderer
  const listSlot = container.querySelector('#mistakesListSlot');
  const renderList = () => {
    const q = mistakeFilters.search.trim().toLowerCase();
    const filtered = mistakes.filter((m) => {
      if (mistakeFilters.subjectId && m.subjectId !== mistakeFilters.subjectId) return false;
      if (mistakeFilters.cause && m.cause !== mistakeFilters.cause) return false;
      if (q) {
        const match = [m.topic, m.summary, m.solution, m.subjectNameSnapshot, m.cause]
          .filter(Boolean)
          .some((val) => val.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      listSlot.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">✅</div>
          <p style="margin:0;">${mistakes.length === 0 ? 'Belum ada catatan kesalahan soal.' : 'Tidak ada catatan kesalahan yang sesuai filter.'}</p>
        </div>
      `;
      return;
    }

    listSlot.innerHTML = `
      <div class="item-list">
        ${filtered
          .map(
            (m) => `
            <article class="list-card">
              <div class="list-card-header">
                <div>
                  <div class="flex flex-wrap gap-xs items-center">
                    <span class="badge badge-primary">${escapeHtml(m.subjectIconSnapshot || '📘')} ${escapeHtml(m.subjectNameSnapshot)}</span>
                    <span class="badge badge-danger">${escapeHtml(m.cause)}</span>
                    <span class="badge badge-neutral">📅 ${escapeHtml(formatDateIndo(m.date))}</span>
                  </div>
                  <h4 style="margin:8px 0 4px;font-size:1.02rem;">${escapeHtml(m.topic)}</h4>
                </div>
                <div class="btn-group">
                  <button type="button" class="btn btn-sm btn-soft-primary" data-err-detail="${m.id}">Lihat Detail</button>
                  <button type="button" class="btn btn-sm btn-outline" data-err-edit="${m.id}">Edit</button>
                  <button type="button" class="btn btn-sm btn-soft-danger" data-err-del="${m.id}">Hapus</button>
                </div>
              </div>
              <p class="text-sm text-secondary" style="margin:6px 0;"><strong>Soal:</strong> ${escapeHtml(m.summary)}</p>
              <p class="text-sm text-success" style="margin:4px 0 0;"><strong>Solusi:</strong> ${escapeHtml(m.solution)}</p>
            </article>
          `
          )
          .join('')}
      </div>
    `;

    listSlot.querySelectorAll('[data-err-detail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = mistakes.find((m) => m.id === btn.dataset.errDetail);
        if (item) openMistakeDetailModal(item);
      });
    });

    listSlot.querySelectorAll('[data-err-edit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        editingMistakeId = btn.dataset.errEdit;
        await renderMistakesPage(container);
        container.querySelector('#mistakeFormCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    listSlot.querySelectorAll('[data-err-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Konfirmasi Penghapusan Data',
          message: 'Apakah kamu yakin ingin menghapus catatan kesalahan soal ini?',
          confirmText: 'Ya, Hapus',
          cancelText: 'Batal',
          danger: true
        });
        if (!ok) return;
        try {
          await deleteMistake(btn.dataset.errDel);
          if (editingMistakeId === btn.dataset.errDel) editingMistakeId = null;
          showToast('Catatan kesalahan berhasil dihapus.', 'success');
          await renderMistakesPage(container);
        } catch {
          showToast('Gagal menghapus catatan kesalahan.', 'error');
        }
      });
    });
  };

  renderList();

  container.querySelector('#mistakeFilterSearch').addEventListener('input', (e) => {
    mistakeFilters.search = e.target.value;
    renderList();
  });
  container.querySelector('#mistakeFilterSubject').addEventListener('change', (e) => {
    mistakeFilters.subjectId = e.target.value;
    renderList();
  });
  container.querySelector('#mistakeFilterCause').addEventListener('change', (e) => {
    mistakeFilters.cause = e.target.value;
    renderList();
  });

  return () => destroyMistakeCharts();
}

function renderMistakeCharts(container, analysis) {
  const causeCanvas = container.querySelector('#mistakeCauseChart');
  const trendCanvas = container.querySelector('#mistakeTrendChart');
  if (!causeCanvas || !trendCanvas) return;

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#cbd5e1' : '#475569';
  const gridColor = isDark ? 'rgba(148,163,184,0.15)' : 'rgba(15,23,42,0.08)';

  if (typeof window.Chart === 'function') {
    causeChartInstance = new window.Chart(causeCanvas, {
      type: 'doughnut',
      data: {
        labels: analysis.causeRanking.map((c) => c.cause),
        datasets: [
          {
            data: analysis.causeRanking.map((c) => c.count),
            backgroundColor: ['#ef4444', '#f59e0b', '#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#ec4899', '#64748b']
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12 } }
        }
      }
    });

    trendChartInstance = new window.Chart(trendCanvas, {
      type: 'line',
      data: {
        labels: analysis.timeline.map((t) => t.month),
        datasets: [
          {
            label: 'Jumlah Kesalahan',
            data: analysis.timeline.map((t) => t.count),
            borderColor: '#ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.16)',
            fill: true,
            tension: 0.3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: textColor }, grid: { color: gridColor } },
          y: { beginAtZero: true, ticks: { precision: 0, color: textColor }, grid: { color: gridColor } }
        },
        plugins: {
          legend: { labels: { color: textColor } }
        }
      }
    });
  } else {
    // Graceful Offline SVG Fallback if Chart.js hasn't been cached yet
    causeCanvas.parentElement.innerHTML = analysis.causeRanking
      .map(
        (c) => `<div class="flex-between text-sm mb-sm"><span>${escapeHtml(c.cause)}</span><strong>${c.count}</strong></div>`
      )
      .join('');
    trendCanvas.parentElement.innerHTML = analysis.timeline
      .map(
        (t) => `<div class="flex-between text-sm mb-sm"><span>${escapeHtml(t.month)}</span><strong>${t.count} kesalahan</strong></div>`
      )
      .join('');
  }
}

function openMistakeDetailModal(item) {
  openModal({
    title: 'Detail Kesalahan Soal',
    size: 'md',
    bodyHtml: `
      <div class="flex flex-wrap gap-xs mb-md">
        <span class="badge badge-primary">${escapeHtml(item.subjectIconSnapshot || '📘')} ${escapeHtml(item.subjectNameSnapshot)}</span>
        <span class="badge badge-danger">${escapeHtml(item.cause)}</span>
        <span class="badge badge-neutral">📅 ${escapeHtml(formatDateIndo(item.date))}</span>
      </div>
      <h4 style="margin:0 0 12px;">${escapeHtml(item.topic)}</h4>

      <div class="list-card mb-sm">
        <div class="text-xs font-bold text-muted mb-sm">RINGKASAN SOAL</div>
        <div style="white-space:pre-wrap;">${escapeHtml(item.summary)}</div>
      </div>

      <div class="list-card" style="border-left:4px solid var(--success);">
        <div class="text-xs font-bold text-success mb-sm">PENYELESAIAN / SOLUSI</div>
        <div style="white-space:pre-wrap;">${escapeHtml(item.solution)}</div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn btn-primary" id="errDetCloseBtn">Tutup</button>`,
    onMount: (root) => {
      root.querySelector('#errDetCloseBtn').addEventListener('click', closeModal);
    }
  });
}

async function openManageCausesModal(onChanged) {
  const causes = await getMistakeCauses();
  openModal({
    title: 'Kelola Kategori Penyebab Salah',
    size: 'md',
    bodyHtml: `
      <div class="flex gap-sm mb-md">
        <input type="text" id="newCauseInput" class="form-input" placeholder="Tambah penyebab baru (contoh: Salah baca opsi)..." />
        <button type="button" class="btn btn-primary" id="addCauseBtn">Tambah</button>
      </div>
      <div id="causesModalList" class="item-list">
        ${causes
          .map(
            (c) => `
            <div class="list-card flex-between" style="padding:10px 14px;">
              <span class="font-bold text-sm">${escapeHtml(c.name)}</span>
              <button type="button" class="btn btn-sm btn-soft-danger" data-del-cause="${c.id}">Hapus</button>
            </div>
          `
          )
          .join('')}
      </div>
    `,
    footerHtml: `<button type="button" class="btn btn-secondary" id="closeCausesBtn">Selesai</button>`,
    onMount: (root) => {
      root.querySelector('#closeCausesBtn').addEventListener('click', () => {
        closeModal();
        if (typeof onChanged === 'function') onChanged();
      });

      root.querySelector('#addCauseBtn').addEventListener('click', async () => {
        const val = root.querySelector('#newCauseInput').value.trim();
        if (!val) {
          showToast('Masukkan nama kategori penyebab.', 'warning');
          return;
        }
        await saveMistakeCause(val);
        showToast('Kategori penyebab ditambahkan.', 'success');
        closeModal();
        openManageCausesModal(onChanged);
        if (typeof onChanged === 'function') onChanged();
      });

      root.querySelectorAll('[data-del-cause]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await deleteMistakeCause(btn.dataset.delCause);
          showToast('Kategori penyebab dihapus.', 'success');
          closeModal();
          openManageCausesModal(onChanged);
          if (typeof onChanged === 'function') onChanged();
        });
      });
    }
  });
}
