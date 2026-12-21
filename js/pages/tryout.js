/**
 * BELAJARKU 5.0.0 — Halaman Sistem Tryout
 * Strictly separates Tryout UTBK (7 subtests, average over valid inputs)
 * and Tryout Mapel INTEN (8 subjects, max 10 scale, total score + trend/subject analysis).
 */

import {
  deleteTryoutInten,
  deleteTryoutUtbk,
  getLocalDateString,
  getTryoutsInten,
  getTryoutsUtbk,
  saveTryoutInten,
  saveTryoutUtbk
} from '../db.js';
import { computeTryoutAnalysis, INTEN_SUBTESTS, UTBK_SUBTESTS } from '../stats.js';
import {
  checkAndNotifyAchievements,
  closeModal,
  confirmDialog,
  escapeHtml,
  formatDateIndo,
  openModal,
  showToast
} from '../ui.js';

let activeTryoutMode = 'utbk'; // 'utbk' | 'inten'
let editingUtbkId = null;
let editingIntenId = null;
let intenChartInstance = null;

function destroyIntenChart() {
  if (intenChartInstance) {
    intenChartInstance.destroy();
    intenChartInstance = null;
  }
}

function calcUtbkPreview(scoresObj) {
  let sum = 0;
  let count = 0;
  for (const st of UTBK_SUBTESTS) {
    const raw = scoresObj[st.key];
    if (raw === '' || raw === null || raw === undefined) continue;
    const num = Number(raw);
    if (!Number.isNaN(num) && num >= 0) {
      sum += num;
      count++;
    }
  }
  return {
    average: count > 0 ? Number((sum / count).toFixed(2)) : 0,
    count
  };
}

function calcIntenPreview(scoresObj) {
  let total = 0;
  let count = 0;
  for (const st of INTEN_SUBTESTS) {
    const raw = scoresObj[st.key];
    if (raw === '' || raw === null || raw === undefined) continue;
    const num = Number(raw);
    if (!Number.isNaN(num) && num >= 0) {
      total += num;
      count++;
    }
  }
  return {
    total: Number(total.toFixed(2)),
    count
  };
}

export async function renderTryoutPage(container) {
  destroyIntenChart();

  const [utbkList, intenList] = await Promise.all([
    getTryoutsUtbk(),
    getTryoutsInten()
  ]);

  const isUtbk = activeTryoutMode === 'utbk';
  const editingUtbk = editingUtbkId ? utbkList.find((t) => t.id === editingUtbkId) : null;
  const editingInten = editingIntenId ? intenList.find((t) => t.id === editingIntenId) : null;
  if (editingUtbkId && !editingUtbk) editingUtbkId = null;
  if (editingIntenId && !editingInten) editingIntenId = null;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h2 class="page-title">Sistem Tryout</h2>
        <p class="page-desc">Catat skor Tryout UTBK dan Tryout Mapel INTEN secara terpisah agar statistik tetap akurat.</p>
      </div>
      <div class="mode-switcher" role="tablist" aria-label="Pilih Mode Tryout">
        <button type="button" class="mode-tab ${isUtbk ? 'active' : ''}" id="tabModeUtbk" role="tab" aria-selected="${isUtbk}">
          🎓 Tryout UTBK (${utbkList.length})
        </button>
        <button type="button" class="mode-tab ${!isUtbk ? 'active' : ''}" id="tabModeInten" role="tab" aria-selected="${!isUtbk}">
          🧪 Tryout Mapel INTEN (${intenList.length})
        </button>
      </div>
    </div>

    <div id="tryoutModeContent"></div>
  `;

  container.querySelector('#tabModeUtbk').addEventListener('click', () => {
    if (activeTryoutMode !== 'utbk') {
      activeTryoutMode = 'utbk';
      renderTryoutPage(container);
    }
  });
  container.querySelector('#tabModeInten').addEventListener('click', () => {
    if (activeTryoutMode !== 'inten') {
      activeTryoutMode = 'inten';
      renderTryoutPage(container);
    }
  });

  const slot = container.querySelector('#tryoutModeContent');
  if (isUtbk) {
    renderUtbkSection(slot, container, utbkList, editingUtbk);
  } else {
    renderIntenSection(slot, container, intenList, editingInten);
  }

  return () => destroyIntenChart();
}

/* ==========================================================================
   MODE 1: TRYOUT UTBK
   ========================================================================== */
function renderUtbkSection(slot, pageContainer, utbkList, editingItem) {
  const initialScores = editingItem?.scores || {};
  const initPrev = calcUtbkPreview(initialScores);

  slot.innerHTML = `
    <!-- Form Input Nilai Tryout UTBK -->
    <section class="card mb-md" id="utbkFormCard" aria-label="Input Nilai Tryout UTBK">
      <div class="card-header">
        <div>
          <h3 class="card-title">${editingItem ? '✏️ Edit Nilai Tryout UTBK' : '🎓 Input Nilai Tryout UTBK'}</h3>
          <p class="card-subtitle">Kosongkan subtes yang belum dikerjakan (tidak akan dihitung sebagai 0 kecuali kamu memasukkan angka 0).</p>
        </div>
        ${editingItem ? `<button type="button" class="btn btn-sm btn-secondary" id="utbkCancelEditBtn">Batal Edit</button>` : ''}
      </div>

      <form id="utbkForm" class="form-grid">
        <div class="form-group">
          <label class="form-label" for="utbkName">Nama / Penyelenggara TO *</label>
          <input type="text" id="utbkName" class="form-input" placeholder="Contoh: TO Akbar Pahamify #4" value="${escapeHtml(editingItem?.name || '')}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="utbkDate">Tanggal TO *</label>
          <input type="date" id="utbkDate" class="form-input" value="${escapeHtml(editingItem?.date || getLocalDateString())}" required />
        </div>

        <div class="form-group full-width">
          <label class="form-label">Nilai Subtes UTBK (Skala 0 – 1000)</label>
          <div class="form-grid-3">
            ${UTBK_SUBTESTS.map((st) => {
              const val = initialScores[st.key];
              const strVal = val !== null && val !== undefined ? String(val) : '';
              return `
                <div class="form-group">
                  <label class="form-label text-xs" for="utbkScore_${st.key}">${escapeHtml(st.label)}</label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    step="0.01"
                    id="utbkScore_${st.key}"
                    data-utbk-subtest="${st.key}"
                    class="form-input utbk-score-input"
                    placeholder="Kosongkan jika belum ada"
                    value="${escapeHtml(strVal)}"
                  />
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="form-group full-width">
          <div class="list-card flex-between" style="border-left:4px solid var(--primary);background:var(--primary-soft);">
            <div>
              <div class="text-xs font-bold text-primary">PREVIEW RATA-RATA SKOR UTBK</div>
              <div class="text-xs text-secondary" id="utbkPreviewMeta">Dihitung dari ${initPrev.count} subtes bernilai valid</div>
            </div>
            <div class="font-extrabold" id="utbkPreviewAvg" style="font-size:1.6rem;color:var(--primary);">
              ${initPrev.average}
            </div>
          </div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="utbkNotes">Evaluasi / Hambatan Pengerjaan</label>
          <textarea id="utbkNotes" class="form-textarea" placeholder="Catat kendala waktu, subtes tersulit, atau strategi perbaikan untuk TO berikutnya...">${escapeHtml(editingItem?.notes || '')}</textarea>
        </div>

        <div class="form-group full-width">
          <div class="btn-group">
            <button type="submit" class="btn btn-primary btn-lg" id="utbkSubmitBtn">
              ${editingItem ? '💾 Simpan Perubahan' : '💾 Simpan Nilai Tryout'}
            </button>
            ${editingItem ? `<button type="button" class="btn btn-secondary btn-lg" id="utbkCancelEditBtn2">Batal</button>` : ''}
          </div>
        </div>
      </form>
    </section>

    <!-- Riwayat Tryout UTBK -->
    <section class="card" aria-label="Riwayat Tryout UTBK">
      <div class="card-header">
        <div>
          <h3 class="card-title">📋 Riwayat Tryout (${utbkList.length} Tryout UTBK)</h3>
          <p class="card-subtitle">Data khusus Tryout UTBK — terpisah dari Tryout Mapel INTEN.</p>
        </div>
      </div>

      ${
        utbkList.length === 0
          ? `
          <div class="empty-state">
            <div class="empty-state-icon">🎓</div>
            <p style="margin:0;">Belum ada riwayat Tryout UTBK yang tercatat.</p>
          </div>
        `
          : `
          <div class="item-list">
            ${utbkList
              .map(
                (to) => `
                <article class="list-card">
                  <div class="list-card-header">
                    <div>
                      <div class="flex flex-wrap gap-xs items-center">
                        <span class="badge badge-primary">Tryout UTBK</span>
                        <span class="badge badge-neutral">📅 ${escapeHtml(formatDateIndo(to.date))}</span>
                        <span class="badge badge-success">Rata-rata: ${to.average}</span>
                      </div>
                      <h4 style="margin:8px 0 6px;font-size:1.05rem;">${escapeHtml(to.name)}</h4>
                    </div>
                    <div class="btn-group">
                      <button type="button" class="btn btn-sm btn-soft-primary" data-utbk-detail="${to.id}">Detail</button>
                      <button type="button" class="btn btn-sm btn-outline" data-utbk-edit="${to.id}">Edit</button>
                      <button type="button" class="btn btn-sm btn-soft-danger" data-utbk-del="${to.id}">Hapus</button>
                    </div>
                  </div>
                  <div class="flex flex-wrap gap-xs mt-sm">
                    ${UTBK_SUBTESTS.map((st) => {
                      const val = to.scores?.[st.key];
                      return `<span class="badge badge-neutral">${escapeHtml(st.short)}: <strong>${val !== null && val !== undefined ? val : '-'}</strong></span>`;
                    }).join('')}
                  </div>
                  ${to.notes ? `<p class="text-sm text-secondary" style="margin:8px 0 0;"><strong>Evaluasi:</strong> ${escapeHtml(to.notes)}</p>` : ''}
                </article>
              `
              )
              .join('')}
          </div>
        `
      }
    </section>
  `;

  // Live Preview calculation
  const scoreInputs = slot.querySelectorAll('.utbk-score-input');
  const previewAvgEl = slot.querySelector('#utbkPreviewAvg');
  const previewMetaEl = slot.querySelector('#utbkPreviewMeta');

  const updatePreview = () => {
    const scores = {};
    scoreInputs.forEach((inp) => {
      scores[inp.dataset.utbkSubtest] = inp.value;
    });
    const res = calcUtbkPreview(scores);
    previewAvgEl.textContent = res.average;
    previewMetaEl.textContent = `Dihitung dari ${res.count} subtes bernilai valid`;
  };
  scoreInputs.forEach((inp) => inp.addEventListener('input', updatePreview));

  // Cancel edit
  const cancelEdit = () => {
    editingUtbkId = null;
    renderTryoutPage(pageContainer);
  };
  slot.querySelector('#utbkCancelEditBtn')?.addEventListener('click', cancelEdit);
  slot.querySelector('#utbkCancelEditBtn2')?.addEventListener('click', cancelEdit);

  // Submit UTBK form
  slot.querySelector('#utbkForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = slot.querySelector('#utbkName').value.trim();
    const date = slot.querySelector('#utbkDate').value;
    const notes = slot.querySelector('#utbkNotes').value.trim();

    if (!name || !date) {
      showToast('Nama tryout dan tanggal TO wajib diisi.', 'warning', 'Validasi Formulir');
      return;
    }

    const scores = {};
    let filledCount = 0;
    for (const inp of scoreInputs) {
      const key = inp.dataset.utbkSubtest;
      const raw = inp.value.trim();
      if (raw === '') {
        scores[key] = null;
      } else {
        const val = Number(raw);
        if (Number.isNaN(val) || val < 0 || val > 1000) {
          showToast('Nilai subtes UTBK harus berada pada rentang 0 – 1000.', 'warning', 'Validasi Nilai');
          inp.focus();
          return;
        }
        scores[key] = val;
        filledCount++;
      }
    }

    if (filledCount === 0) {
      showToast('Masukkan minimal satu nilai subtes UTBK.', 'warning', 'Validasi Nilai');
      return;
    }

    try {
      await saveTryoutUtbk({
        id: editingItem?.id,
        name,
        date,
        scores,
        notes
      });
      const wasEdit = Boolean(editingItem);
      editingUtbkId = null;
      showToast(
        wasEdit ? 'Perubahan Tryout UTBK berhasil disimpan!' : 'Nilai Tryout UTBK berhasil disimpan!',
        'success'
      );
      await renderTryoutPage(pageContainer);
      await checkAndNotifyAchievements();
    } catch (err) {
      console.error(err);
      showToast('Gagal menyimpan nilai Tryout UTBK.', 'error');
    }
  });

  // History Actions
  slot.querySelectorAll('[data-utbk-detail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const to = utbkList.find((x) => x.id === btn.dataset.utbkDetail);
      if (to) openTryoutDetailModal('utbk', to);
    });
  });

  slot.querySelectorAll('[data-utbk-edit]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      editingUtbkId = btn.dataset.utbkEdit;
      await renderTryoutPage(pageContainer);
      pageContainer.querySelector('#utbkFormCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  slot.querySelectorAll('[data-utbk-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Hapus Data TO?',
        message: 'Apakah kamu yakin ingin menghapus data TO ini? Data yang dihapus tidak dapat dipulihkan.',
        confirmText: 'Ya, Hapus',
        cancelText: 'Batal',
        danger: true
      });
      if (!ok) return;
      try {
        await deleteTryoutUtbk(btn.dataset.utbkDel);
        if (editingUtbkId === btn.dataset.utbkDel) editingUtbkId = null;
        showToast('Data Tryout UTBK berhasil dihapus.', 'success');
        await renderTryoutPage(pageContainer);
      } catch {
        showToast('Gagal menghapus data Tryout UTBK.', 'error');
      }
    });
  });
}

/* ==========================================================================
   MODE 2: TRYOUT MAPEL INTEN (Max 10 Scale, Total Score, Separate Storage)
   ========================================================================== */
function renderIntenSection(slot, pageContainer, intenList, editingItem) {
  const initialScores = editingItem?.scores || {};
  const initPrev = calcIntenPreview(initialScores);
  const analysis = computeTryoutAnalysis('inten', { tryoutsInten: intenList });

  slot.innerHTML = `
    <!-- Form Input Tryout Mapel INTEN -->
    <section class="card mb-md" id="intenFormCard" aria-label="Input Nilai Tryout Mapel INTEN">
      <div class="card-header">
        <div>
          <h3 class="card-title">${editingItem ? '✏️ Edit Tryout Mapel INTEN' : '🧪 Input Nilai Tryout Mapel INTEN'}</h3>
          <p class="card-subtitle">Format khusus sistem INTEN (maksimal nilai 10 per mata pelajaran). Tidak dicampur ke rata-rata UTBK.</p>
        </div>
        ${editingItem ? `<button type="button" class="btn btn-sm btn-secondary" id="intenCancelEditBtn">Batal Edit</button>` : ''}
      </div>

      <form id="intenForm" class="form-grid">
        <div class="form-group">
          <label class="form-label" for="intenName">Nama Tryout Mapel INTEN *</label>
          <input type="text" id="intenName" class="form-input" placeholder="Contoh: TO Progresif INTEN #3" value="${escapeHtml(editingItem?.name || '')}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="intenDate">Tanggal TO *</label>
          <input type="date" id="intenDate" class="form-input" value="${escapeHtml(editingItem?.date || getLocalDateString())}" required />
        </div>

        <div class="form-group full-width">
          <label class="form-label">Nilai Mata Pelajaran INTEN (Skala 0 – 10)</label>
          <div class="grid-4" style="gap:12px;">
            ${INTEN_SUBTESTS.map((st) => {
              const val = initialScores[st.key];
              const strVal = val !== null && val !== undefined ? String(val) : '';
              return `
                <div class="form-group">
                  <label class="form-label text-xs" for="intenScore_${st.key}">${escapeHtml(st.label)}</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.01"
                    id="intenScore_${st.key}"
                    data-inten-subtest="${st.key}"
                    class="form-input inten-score-input"
                    placeholder="0 – 10"
                    value="${escapeHtml(strVal)}"
                  />
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="form-group full-width">
          <div class="list-card flex-between" style="border-left:4px solid var(--purple);background:var(--purple-soft);">
            <div>
              <div class="text-xs font-bold" style="color:var(--purple);">PREVIEW TOTAL NILAI INTEN</div>
              <div class="text-xs text-secondary" id="intenPreviewMeta">Total dari ${initPrev.count} mata pelajaran terisi (Skala maks 10/mapel)</div>
            </div>
            <div class="font-extrabold" id="intenPreviewTotal" style="font-size:1.6rem;color:var(--purple);">
              ${initPrev.total}
            </div>
          </div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="intenNotes">Evaluasi / Catatan Pengerjaan</label>
          <textarea id="intenNotes" class="form-textarea" placeholder="Catat evaluasi per mata pelajaran INTEN...">${escapeHtml(editingItem?.notes || '')}</textarea>
        </div>

        <div class="form-group full-width">
          <div class="btn-group">
            <button type="submit" class="btn btn-primary btn-lg" id="intenSubmitBtn">
              ${editingItem ? '💾 Simpan Perubahan' : '💾 Simpan Nilai INTEN'}
            </button>
            ${editingItem ? `<button type="button" class="btn btn-secondary btn-lg" id="intenCancelEditBtn2">Batal</button>` : ''}
          </div>
        </div>
      </form>
    </section>

    <!-- Grafik Perkembangan & Analisis Detail Tiap Mata Pelajaran INTEN -->
    ${
      intenList.length > 0
        ? `
        <section class="grid-2 mb-md" aria-label="Analisis INTEN">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">📈 Grafik Perkembangan Total INTEN</h3>
                <p class="card-subtitle">Rata-rata Total INTEN: <strong>${analysis.overallAvg}</strong></p>
              </div>
            </div>
            <div class="chart-canvas-wrap" style="min-height:240px;">
              <canvas id="intenTrendChart"></canvas>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">🔬 Analisis Detail Tiap Mata Pelajaran</h3>
                <p class="card-subtitle">Skala nilai 0 – 10</p>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Mata Pelajaran</th>
                    <th>Terakhir</th>
                    <th>Rata-rata</th>
                    <th>Perubahan</th>
                  </tr>
                </thead>
                <tbody>
                  ${analysis.subtestStats
                    .map(
                      (s) => `
                      <tr>
                        <td class="font-bold">${escapeHtml(s.label)}</td>
                        <td>${s.latest !== null ? s.latest : '-'}</td>
                        <td>${s.average !== null ? s.average : '-'}</td>
                        <td>
                          ${
                            s.delta === null
                              ? '<span class="text-muted">-</span>'
                              : s.delta > 0
                              ? `<span class="text-success font-bold">+${s.delta}</span>`
                              : s.delta < 0
                              ? `<span class="text-danger font-bold">${s.delta}</span>`
                              : '<span class="text-muted">0</span>'
                          }
                        </td>
                      </tr>
                    `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      `
        : ''
    }

    <!-- Riwayat Tryout INTEN -->
    <section class="card" aria-label="Riwayat Tryout Mapel INTEN">
      <div class="card-header">
        <div>
          <h3 class="card-title">📋 Riwayat Tryout (${intenList.length} Tryout Mapel INTEN)</h3>
          <p class="card-subtitle">Data khusus Tryout Mapel INTEN — terpisah dari perhitungan rata-rata UTBK.</p>
        </div>
      </div>

      ${
        intenList.length === 0
          ? `
          <div class="empty-state">
            <div class="empty-state-icon">🧪</div>
            <p style="margin:0;">Belum ada riwayat Tryout Mapel INTEN yang tercatat.</p>
          </div>
        `
          : `
          <div class="item-list">
            ${intenList
              .map(
                (to) => `
                <article class="list-card">
                  <div class="list-card-header">
                    <div>
                      <div class="flex flex-wrap gap-xs items-center">
                        <span class="badge badge-purple">Tryout INTEN</span>
                        <span class="badge badge-neutral">📅 ${escapeHtml(formatDateIndo(to.date))}</span>
                        <span class="badge badge-success">Total Nilai: ${to.total}</span>
                      </div>
                      <h4 style="margin:8px 0 6px;font-size:1.05rem;">${escapeHtml(to.name)}</h4>
                    </div>
                    <div class="btn-group">
                      <button type="button" class="btn btn-sm btn-soft-primary" data-inten-detail="${to.id}">Detail</button>
                      <button type="button" class="btn btn-sm btn-outline" data-inten-edit="${to.id}">Edit</button>
                      <button type="button" class="btn btn-sm btn-soft-danger" data-inten-del="${to.id}">Hapus</button>
                    </div>
                  </div>
                  <div class="flex flex-wrap gap-xs mt-sm">
                    ${INTEN_SUBTESTS.map((st) => {
                      const val = to.scores?.[st.key];
                      return `<span class="badge badge-neutral">${escapeHtml(st.short)}: <strong>${val !== null && val !== undefined ? val : '-'}</strong></span>`;
                    }).join('')}
                  </div>
                  ${to.notes ? `<p class="text-sm text-secondary" style="margin:8px 0 0;"><strong>Evaluasi:</strong> ${escapeHtml(to.notes)}</p>` : ''}
                </article>
              `
              )
              .join('')}
          </div>
        `
      }
    </section>
  `;

  // Render INTEN Trend Chart
  if (intenList.length > 0) {
    const canvas = slot.querySelector('#intenTrendChart');
    if (canvas && typeof window.Chart === 'function') {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const textColor = isDark ? '#cbd5e1' : '#475569';
      const gridColor = isDark ? 'rgba(148,163,184,0.15)' : 'rgba(15,23,42,0.08)';

      intenChartInstance = new window.Chart(canvas, {
        type: 'line',
        data: {
          labels: analysis.chronological.map((t) => `${t.date} (${t.name})`),
          datasets: [
            {
              label: 'Total Nilai INTEN',
              data: analysis.chronological.map((t) => t.total),
              borderColor: '#9333ea',
              backgroundColor: 'rgba(147, 51, 234, 0.16)',
              fill: true,
              tension: 0.3
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { ticks: { color: textColor, maxRotation: 25 }, grid: { color: gridColor } },
            y: { beginAtZero: true, ticks: { color: textColor }, grid: { color: gridColor } }
          },
          plugins: { legend: { labels: { color: textColor } } }
        }
      });
    }
  }

  // Live Preview calculation
  const scoreInputs = slot.querySelectorAll('.inten-score-input');
  const previewTotalEl = slot.querySelector('#intenPreviewTotal');
  const previewMetaEl = slot.querySelector('#intenPreviewMeta');

  const updatePreview = () => {
    const scores = {};
    scoreInputs.forEach((inp) => {
      scores[inp.dataset.intenSubtest] = inp.value;
    });
    const res = calcIntenPreview(scores);
    previewTotalEl.textContent = res.total;
    previewMetaEl.textContent = `Total dari ${res.count} mata pelajaran terisi (Skala maks 10/mapel)`;
  };
  scoreInputs.forEach((inp) => inp.addEventListener('input', updatePreview));

  // Cancel edit
  const cancelEdit = () => {
    editingIntenId = null;
    renderTryoutPage(pageContainer);
  };
  slot.querySelector('#intenCancelEditBtn')?.addEventListener('click', cancelEdit);
  slot.querySelector('#intenCancelEditBtn2')?.addEventListener('click', cancelEdit);

  // Submit INTEN Form
  slot.querySelector('#intenForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = slot.querySelector('#intenName').value.trim();
    const date = slot.querySelector('#intenDate').value;
    const notes = slot.querySelector('#intenNotes').value.trim();

    if (!name || !date) {
      showToast('Nama Tryout INTEN dan tanggal wajib diisi.', 'warning', 'Validasi Formulir');
      return;
    }

    const scores = {};
    let filledCount = 0;
    for (const inp of scoreInputs) {
      const key = inp.dataset.intenSubtest;
      const raw = inp.value.trim();
      if (raw === '') {
        scores[key] = null;
      } else {
        const val = Number(raw);
        if (Number.isNaN(val) || val < 0 || val > 10) {
          showToast('Nilai Tryout INTEN harus berada pada rentang 0 sampai maksimal 10.', 'warning', 'Validasi Nilai INTEN');
          inp.focus();
          return;
        }
        scores[key] = val;
        filledCount++;
      }
    }

    if (filledCount === 0) {
      showToast('Masukkan minimal satu nilai mata pelajaran INTEN.', 'warning', 'Validasi Nilai');
      return;
    }

    try {
      await saveTryoutInten({
        id: editingItem?.id,
        name,
        date,
        scores,
        notes
      });
      const wasEdit = Boolean(editingItem);
      editingIntenId = null;
      showToast(
        wasEdit ? 'Perubahan Tryout INTEN berhasil disimpan!' : 'Nilai Tryout Mapel INTEN berhasil disimpan!',
        'success'
      );
      await renderTryoutPage(pageContainer);
      await checkAndNotifyAchievements();
    } catch (err) {
      console.error(err);
      showToast('Gagal menyimpan Tryout Mapel INTEN.', 'error');
    }
  });

  // History Actions
  slot.querySelectorAll('[data-inten-detail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const to = intenList.find((x) => x.id === btn.dataset.intenDetail);
      if (to) openTryoutDetailModal('inten', to);
    });
  });

  slot.querySelectorAll('[data-inten-edit]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      editingIntenId = btn.dataset.intenEdit;
      await renderTryoutPage(pageContainer);
      pageContainer.querySelector('#intenFormCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  slot.querySelectorAll('[data-inten-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Hapus Data TO?',
        message: 'Apakah kamu yakin ingin menghapus data TO ini? Data yang dihapus tidak dapat dipulihkan.',
        confirmText: 'Ya, Hapus',
        cancelText: 'Batal',
        danger: true
      });
      if (!ok) return;
      try {
        await deleteTryoutInten(btn.dataset.intenDel);
        if (editingIntenId === btn.dataset.intenDel) editingIntenId = null;
        showToast('Data Tryout INTEN berhasil dihapus.', 'success');
        await renderTryoutPage(pageContainer);
      } catch {
        showToast('Gagal menghapus data Tryout INTEN.', 'error');
      }
    });
  });
}

function openTryoutDetailModal(mode, to) {
  const isUtbk = mode === 'utbk';
  const subtests = isUtbk ? UTBK_SUBTESTS : INTEN_SUBTESTS;

  openModal({
    title: `Detail Tryout ${isUtbk ? 'UTBK' : 'Mapel INTEN'}`,
    size: 'md',
    bodyHtml: `
      <div class="flex flex-wrap gap-xs mb-md">
        <span class="badge ${isUtbk ? 'badge-primary' : 'badge-purple'}">${isUtbk ? 'Tryout UTBK' : 'Tryout INTEN'}</span>
        <span class="badge badge-neutral">📅 ${escapeHtml(formatDateIndo(to.date))}</span>
        <span class="badge badge-success">${isUtbk ? `Rata-rata Skor: ${to.average}` : `Total Nilai: ${to.total}`}</span>
      </div>
      <h4 style="margin:0 0 12px;">${escapeHtml(to.name)}</h4>

      <div class="table-wrap mb-md">
        <table class="data-table">
          <thead>
            <tr>
              <th>Subtes / Mata Pelajaran</th>
              <th>Nilai</th>
            </tr>
          </thead>
          <tbody>
            ${subtests
              .map((st) => {
                const val = to.scores?.[st.key];
                return `
                  <tr>
                    <td>${escapeHtml(st.label)}</td>
                    <td class="font-bold">${val !== null && val !== undefined ? val : '<span class="text-muted">Tidak diisi</span>'}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>

      <div class="list-card">
        <div class="text-xs font-bold text-muted mb-sm">EVALUASI / HAMBATAN PENGERJAAN</div>
        <div style="white-space:pre-wrap;">${escapeHtml(to.notes || 'Tidak ada catatan evaluasi.')}</div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn btn-primary" id="toDetCloseBtn">Tutup</button>`,
    onMount: (root) => {
      root.querySelector('#toDetCloseBtn').addEventListener('click', closeModal);
    }
  });
}
