/**
 * BELAJARKU 5.0.0 — Halaman Progress Saya
 * Separates Progress UTBK & Progress Mapel INTEN, target score animated progress bar,
 * automated weakest-subtest analysis, trend chart, 5-type subtest diagram selector
 * (Bar, Line, Pie, Piktogram, Flowchart), and real study time distribution.
 */

import { getAllDatabaseData } from '../db.js';
import {
  computeStudyDistribution,
  computeTryoutAnalysis,
  formatHours
} from '../stats.js';
import { escapeHtml } from '../ui.js';

let progressState = {
  mode: 'utbk', // 'utbk' | 'inten'
  subtestChartType: 'bar', // 'bar' | 'line' | 'pie' | 'piktogram' | 'flowchart'
  distChartType: 'pie' // 'pie' | 'bar' | 'piktogram'
};

const chartRefs = {
  trend: null,
  subtest: null,
  distribution: null
};

function destroyProgressCharts() {
  for (const key of Object.keys(chartRefs)) {
    if (chartRefs[key]) {
      chartRefs[key].destroy();
      chartRefs[key] = null;
    }
  }
}

const PALETTE = [
  '#4f46e5',
  '#7c3aed',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#14b8a6',
  '#6366f1',
  '#84cc16'
];

function getChartColors() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    text: isDark ? '#cbd5e1' : '#475569',
    grid: isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)'
  };
}

export async function renderProgressPage(container, { navigate }) {
  destroyProgressCharts();

  const data = await getAllDatabaseData();
  const isUtbk = progressState.mode === 'utbk';
  const analysis = computeTryoutAnalysis(progressState.mode, data);
  const distribution = computeStudyDistribution(data.studyLogs || []);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h2 class="page-title">Progress Saya</h2>
        <p class="page-desc">Analisis perkembangan skor tryout, deteksi kelemahan utama, dan distribusi waktu belajarmu.</p>
      </div>
      <div class="mode-switcher" role="tablist" aria-label="Pilih Mode Progress">
        <button type="button" class="mode-tab ${isUtbk ? 'active' : ''}" id="progModeUtbk" role="tab" aria-selected="${isUtbk}">
          🎓 Progress UTBK
        </button>
        <button type="button" class="mode-tab ${!isUtbk ? 'active' : ''}" id="progModeInten" role="tab" aria-selected="${!isUtbk}">
          🧪 Progress Mapel INTEN
        </button>
      </div>
    </div>

    <!-- Progress Menuju Target Skor -->
    <section class="card mb-md" aria-label="Progress Menuju Target Skor">
      ${
        isUtbk
          ? renderUtbkTargetSection(analysis)
          : renderIntenSummarySection(analysis)
      }
    </section>

    <!-- Analisis Otomatis: Kelemahan Utama -->
    <section class="card mb-md" aria-label="Analisis Otomatis">
      <div class="card-header">
        <div>
          <h3 class="card-title">🔍 Analisis Otomatis</h3>
          <p class="card-subtitle">Subbagian: <strong>Kelemahan Utama</strong> berdasarkan riwayat ${isUtbk ? 'Tryout UTBK' : 'Tryout Mapel INTEN'}</p>
        </div>
      </div>

      ${
        analysis.weakest
          ? `
          <div class="grid-3 mb-md">
            <div class="list-card" style="border-left:4px solid var(--danger);">
              <div class="text-xs text-muted">Subtes / Mapel Terlemah</div>
              <div class="font-bold mt-sm" style="font-size:1.05rem;">${escapeHtml(analysis.weakest.label)}</div>
              <div class="text-xs text-danger font-bold mt-sm">Rata-rata: ${analysis.weakest.average}</div>
            </div>
            <div class="list-card">
              <div class="text-xs text-muted">Nilai Terakhir</div>
              <div class="font-extrabold mt-sm" style="font-size:1.45rem;">${analysis.weakest.latest ?? '-'}</div>
              <div class="text-xs text-muted">Dari ${analysis.weakest.count} kali tryout</div>
            </div>
            <div class="list-card">
              <div class="text-xs text-muted">Perubahan Nilai</div>
              <div class="font-extrabold mt-sm" style="font-size:1.45rem;">
                ${
                  analysis.weakest.delta === null
                    ? '<span class="text-muted">-</span>'
                    : analysis.weakest.delta > 0
                    ? `<span class="text-success">+${analysis.weakest.delta}</span>`
                    : analysis.weakest.delta < 0
                    ? `<span class="text-danger">${analysis.weakest.delta}</span>`
                    : '<span class="text-muted">0</span>'
                }
              </div>
              <div class="text-xs text-muted">Dibanding tryout sebelumnya</div>
            </div>
          </div>

          <div class="list-card" style="background:var(--primary-soft);border-color:var(--primary);">
            <div class="text-xs font-bold text-primary mb-sm">💡 SARAN FOKUS BELAJAR</div>
            <p class="text-sm" style="margin:0;">${escapeHtml(analysis.advice)}</p>
          </div>
        `
          : `
          <div class="empty-state" style="padding:24px;">
            <div class="empty-state-icon">📊</div>
            <p style="margin:0 0 10px;">Belum ada data ${isUtbk ? 'Tryout UTBK' : 'Tryout Mapel INTEN'} untuk dianalisis.</p>
            <button type="button" class="btn btn-sm btn-primary" id="progGoTryoutBtn">Input Nilai Tryout</button>
          </div>
        `
      }
    </section>

    <!-- Trend Rata-rata Skor -->
    <section class="card mb-md" aria-label="Trend Rata-rata Skor">
      <div class="card-header">
        <div>
          <h3 class="card-title">📈 ${isUtbk ? 'Trend Rata-rata Skor' : 'Trend Total Nilai INTEN'}</h3>
          <p class="card-subtitle">Perkembangan nilai dari waktu ke waktu (${analysis.count} tryout tercatat)</p>
        </div>
      </div>

      ${
        analysis.count === 0
          ? `<div class="empty-state" style="padding:24px;"><p style="margin:0;">Grafik tren akan muncul setelah kamu mencatat minimal satu tryout ${isUtbk ? 'UTBK' : 'INTEN'}.</p></div>`
          : `<div class="chart-canvas-wrap" id="progTrendWrap"><canvas id="progTrendCanvas"></canvas></div>`
      }
    </section>

    <!-- Grafik Detail Subtes -->
    <section class="card mb-md" aria-label="Grafik Detail Subtes">
      <div class="card-header">
        <div>
          <h3 class="card-title">📊 Grafik Detail Subtes</h3>
          <p class="card-subtitle">Perbandingan performa setiap ${isUtbk ? 'subtes UTBK' : 'mata pelajaran INTEN'}</p>
        </div>
        <div class="flex items-center gap-sm">
          <label class="form-label text-xs" for="subtestChartTypeSelect" style="margin:0;">Jenis Diagram:</label>
          <select id="subtestChartTypeSelect" class="form-select" style="width:auto;min-width:150px;">
            <option value="bar" ${progressState.subtestChartType === 'bar' ? 'selected' : ''}>Bar</option>
            <option value="line" ${progressState.subtestChartType === 'line' ? 'selected' : ''}>Line</option>
            <option value="pie" ${progressState.subtestChartType === 'pie' ? 'selected' : ''}>Pie</option>
            <option value="piktogram" ${progressState.subtestChartType === 'piktogram' ? 'selected' : ''}>Piktogram</option>
            <option value="flowchart" ${progressState.subtestChartType === 'flowchart' ? 'selected' : ''}>Flowchart</option>
          </select>
        </div>
      </div>

      <div id="subtestDiagramSlot"></div>
    </section>

    <!-- Distribusi Waktu Belajar Per Kategori -->
    <section class="card" aria-label="Distribusi Waktu Belajar Per Kategori">
      <div class="card-header">
        <div>
          <h3 class="card-title">⏱️ Distribusi Waktu Belajar Per Kategori</h3>
          <p class="card-subtitle">Dihitung langsung dari catatan Belajar Harian & Kalender (${formatHours(distribution.totalHours)} Jam total)</p>
        </div>
        <div class="flex items-center gap-sm">
          <label class="form-label text-xs" for="distChartTypeSelect" style="margin:0;">Jenis Diagram:</label>
          <select id="distChartTypeSelect" class="form-select" style="width:auto;min-width:140px;">
            <option value="pie" ${progressState.distChartType === 'pie' ? 'selected' : ''}>Pie</option>
            <option value="bar" ${progressState.distChartType === 'bar' ? 'selected' : ''}>Bar</option>
            <option value="piktogram" ${progressState.distChartType === 'piktogram' ? 'selected' : ''}>Piktogram</option>
          </select>
        </div>
      </div>

      ${
        distribution.items.length === 0
          ? `
          <div class="empty-state" style="padding:26px;">
            <div class="empty-state-icon">⏱️</div>
            <p style="margin:0 0 10px;">Belum ada log waktu belajar untuk ditampilkan.</p>
            <button type="button" class="btn btn-sm btn-primary" id="progGoDailyBtn">Catat Belajar Harian</button>
          </div>
        `
          : `
          <div class="grid-2 mb-md">
            <div class="list-card" style="border-left:4px solid var(--success);">
              <div class="text-xs text-muted">Waktu Belajar Terbanyak</div>
              <div class="font-bold mt-sm">${escapeHtml(distribution.mostStudied.icon)} ${escapeHtml(distribution.mostStudied.label)}</div>
              <div class="text-xs text-success font-bold">${formatHours(distribution.mostStudied.hours)} Jam (${distribution.mostStudied.percentage}%)</div>
            </div>
            <div class="list-card" style="border-left:4px solid var(--warning);">
              <div class="text-xs text-muted">Waktu Belajar Paling Sedikit</div>
              <div class="font-bold mt-sm">${escapeHtml(distribution.leastStudied.icon)} ${escapeHtml(distribution.leastStudied.label)}</div>
              <div class="text-xs text-warning font-bold">${formatHours(distribution.leastStudied.hours)} Jam (${distribution.leastStudied.percentage}%)</div>
            </div>
          </div>

          <div class="grid-2">
            <div id="distDiagramSlot"></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Mata Pelajaran</th>
                    <th>Durasi</th>
                    <th>Persentase</th>
                  </tr>
                </thead>
                <tbody>
                  ${distribution.items
                    .map(
                      (it) => `
                      <tr>
                        <td>${escapeHtml(it.icon)} <strong>${escapeHtml(it.label)}</strong></td>
                        <td>${formatHours(it.hours)} Jam</td>
                        <td><span class="badge badge-primary">${it.percentage}%</span></td>
                      </tr>
                    `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
      }
    </section>
  `;

  // Smooth progress bar animation
  requestAnimationFrame(() => {
    const fill = container.querySelector('#targetProgressBarFill');
    if (fill) {
      fill.style.width = `${fill.dataset.targetWidth || 0}%`;
    }
  });

  // Mode Switchers
  container.querySelector('#progModeUtbk').addEventListener('click', () => {
    if (progressState.mode !== 'utbk') {
      progressState.mode = 'utbk';
      renderProgressPage(container, { navigate });
    }
  });
  container.querySelector('#progModeInten').addEventListener('click', () => {
    if (progressState.mode !== 'inten') {
      progressState.mode = 'inten';
      renderProgressPage(container, { navigate });
    }
  });

  container.querySelector('#progGoTryoutBtn')?.addEventListener('click', () => navigate('tryout'));
  container.querySelector('#progGoDailyBtn')?.addEventListener('click', () => navigate('belajar-harian'));
  container.querySelector('#progGoSettingsBtn')?.addEventListener('click', () => navigate('pengaturan'));

  // Render Trend Chart
  if (analysis.count > 0) {
    renderTrendChart(container, analysis, isUtbk);
  }

  // Render Subtest Detail Diagram + Switcher
  const subtestSlot = container.querySelector('#subtestDiagramSlot');
  renderSubtestDiagram(subtestSlot, analysis, isUtbk);

  container.querySelector('#subtestChartTypeSelect').addEventListener('change', (e) => {
    progressState.subtestChartType = e.target.value;
    if (chartRefs.subtest) {
      chartRefs.subtest.destroy();
      chartRefs.subtest = null;
    }
    renderSubtestDiagram(subtestSlot, analysis, isUtbk);
  });

  // Render Distribution Diagram + Switcher
  if (distribution.items.length > 0) {
    const distSlot = container.querySelector('#distDiagramSlot');
    renderDistributionDiagram(distSlot, distribution);

    container.querySelector('#distChartTypeSelect').addEventListener('change', (e) => {
      progressState.distChartType = e.target.value;
      if (chartRefs.distribution) {
        chartRefs.distribution.destroy();
        chartRefs.distribution = null;
      }
      renderDistributionDiagram(distSlot, distribution);
    });
  }

  return () => destroyProgressCharts();
}

function renderUtbkTargetSection(analysis) {
  const hasTarget = analysis.targetScore > 0;
  return `
    <div class="card-header">
      <div>
        <h3 class="card-title">🎯 Progress Menuju Target Skor</h3>
        <p class="card-subtitle">Perbandingan rata-rata skor UTBK saat ini terhadap target skor di Pengaturan</p>
      </div>
      ${
        !hasTarget
          ? `<button type="button" class="btn btn-sm btn-soft-primary" id="progGoSettingsBtn">Atur Target Skor</button>`
          : `<span class="badge ${analysis.targetPercentActual >= 100 ? 'badge-success' : 'badge-primary'}">${analysis.targetPercentActual}% progress</span>`
      }
    </div>

    ${
      !hasTarget
        ? `
        <div class="empty-state" style="padding:20px;">
          <p style="margin:0;">Belum ada target skor UTBK yang diatur (Target Skor saat ini: 0). Atur target skormu di halaman Pengaturan.</p>
        </div>
      `
        : `
        <div class="flex-between flex-wrap mb-sm">
          <div>
            <span class="font-extrabold" style="font-size:1.5rem;color:var(--primary);">${analysis.overallAvg}</span>
            <span class="text-sm text-muted"> skor rata-rata dari </span>
            <span class="font-bold">${analysis.targetScore} target skor</span>
          </div>
          <div class="text-sm font-bold">
            ${
              analysis.targetPercentActual > 100
                ? `<span class="text-success">Melampaui target! (${analysis.targetPercentActual}%)</span>`
                : `${analysis.targetPercentCapped}% tercapai`
            }
          </div>
        </div>
        <div class="progress-bar-wrap" role="progressbar" aria-valuenow="${analysis.targetPercentCapped}" aria-valuemin="0" aria-valuemax="100">
          <div id="targetProgressBarFill" class="progress-bar-fill" style="width:0%;" data-target-width="${analysis.targetPercentCapped}"></div>
        </div>
      `
    }
  `;
}

function renderIntenSummarySection(analysis) {
  const bestTotal =
    analysis.chronological.length > 0
      ? Math.max(...analysis.chronological.map((t) => Number(t.total) || 0))
      : 0;
  return `
    <div class="card-header">
      <div>
        <h3 class="card-title">🧪 Ringkasan Progress Mapel INTEN</h3>
        <p class="card-subtitle">Data terpisah khusus hasil Tryout Mapel INTEN (Skala 0 – 10 per mapel)</p>
      </div>
    </div>
    <div class="grid-3">
      <div class="list-card">
        <div class="text-xs text-muted">Jumlah TO INTEN</div>
        <div class="font-extrabold mt-sm" style="font-size:1.45rem;">${analysis.count} Kali</div>
      </div>
      <div class="list-card">
        <div class="text-xs text-muted">Rata-rata Total Nilai</div>
        <div class="font-extrabold mt-sm" style="font-size:1.45rem;color:var(--purple);">${analysis.overallAvg}</div>
      </div>
      <div class="list-card">
        <div class="text-xs text-muted">Total Nilai Tertinggi</div>
        <div class="font-extrabold mt-sm" style="font-size:1.45rem;color:var(--success);">${bestTotal}</div>
      </div>
    </div>
  `;
}

function renderTrendChart(container, analysis, isUtbk) {
  const canvas = container.querySelector('#progTrendCanvas');
  if (!canvas) return;
  const colors = getChartColors();

  const labels = analysis.chronological.map((t) => `${t.date} • ${t.name}`);
  const values = analysis.chronological.map((t) => (isUtbk ? t.average : t.total));

  if (typeof window.Chart === 'function') {
    chartRefs.trend = new window.Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: isUtbk ? 'Rata-rata Skor UTBK' : 'Total Nilai INTEN',
            data: values,
            borderColor: isUtbk ? '#4f46e5' : '#9333ea',
            backgroundColor: isUtbk ? 'rgba(79,70,229,0.16)' : 'rgba(147,51,234,0.16)',
            pointRadius: 5,
            pointHoverRadius: 7,
            fill: true,
            tension: 0.28
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: colors.text, maxRotation: 25 }, grid: { color: colors.grid } },
          y: { beginAtZero: true, ticks: { color: colors.text }, grid: { color: colors.grid } }
        },
        plugins: {
          legend: { labels: { color: colors.text } },
          tooltip: { mode: 'index', intersect: false }
        }
      }
    });
  } else {
    container.querySelector('#progTrendWrap').innerHTML = values
      .map(
        (v, i) => `<div class="list-card flex-between mb-sm"><span>${escapeHtml(labels[i])}</span><strong>${v}</strong></div>`
      )
      .join('');
  }
}

function renderSubtestDiagram(slot, analysis, isUtbk) {
  const validStats = analysis.subtestStats.filter((s) => s.average !== null);
  if (validStats.length === 0) {
    slot.innerHTML = `<div class="empty-state" style="padding:24px;"><p style="margin:0;">Belum ada nilai subtes yang tercatat untuk ditampilkan.</p></div>`;
    return;
  }

  const type = progressState.subtestChartType;
  const colors = getChartColors();

  // Piktogram representation
  if (type === 'piktogram') {
    const unitStep = isUtbk ? 50 : 1;
    const iconChar = isUtbk ? '🟦' : '🟪';
    slot.innerHTML = `
      <div class="text-xs text-muted mb-sm">Keterangan Piktogram: 1 ikon (${iconChar}) mewakili ${unitStep} poin rata-rata.</div>
      <div class="piktogram-grid">
        ${validStats
          .map((st) => {
            const count = Math.max(1, Math.round(st.average / unitStep));
            const capped = Math.min(20, count);
            return `
              <div class="piktogram-row">
                <div class="font-bold text-sm">${escapeHtml(st.label)}</div>
                <div class="piktogram-icons" aria-label="${st.average} poin">
                  ${iconChar.repeat(capped)}
                </div>
                <div class="font-extrabold text-right">${st.average}</div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
    return;
  }

  // Flowchart representation (Ordered from weakest priority to strongest strength)
  if (type === 'flowchart') {
    const ordered = [...validStats].sort((a, b) => a.average - b.average);
    slot.innerHTML = `
      <div class="text-xs text-muted mb-sm">Alur Prioritas Belajar (diurutkan dari nilai terendah hingga tertinggi):</div>
      <div class="flowchart-wrap">
        ${ordered
          .map(
            (st, idx) => `
            <div class="flowchart-node" style="border-color:${idx === 0 ? 'var(--danger)' : idx === ordered.length - 1 ? 'var(--success)' : 'var(--primary)'};">
              <div class="text-xs font-bold" style="color:${idx === 0 ? 'var(--danger)' : idx === ordered.length - 1 ? 'var(--success)' : 'var(--primary)'};">
                ${idx === 0 ? 'Prioritas #1' : idx === ordered.length - 1 ? 'Terkuat' : `Tahap #${idx + 1}`}
              </div>
              <div class="flowchart-node-title">${escapeHtml(st.short)}</div>
              <div class="flowchart-node-val">${st.average}</div>
              <div class="text-xs text-muted">Akhir: ${st.latest ?? '-'}</div>
            </div>
            ${idx < ordered.length - 1 ? `<span class="flowchart-arrow" aria-hidden="true">→</span>` : ''}
          `
          )
          .join('')}
      </div>
    `;
    return;
  }

  // Chart.js modes: Bar, Line, Pie
  slot.innerHTML = `<div class="chart-canvas-wrap"><canvas id="subtestChartCanvas"></canvas></div>`;
  const canvas = slot.querySelector('#subtestChartCanvas');

  if (typeof window.Chart !== 'function') {
    slot.innerHTML = validStats
      .map((s) => `<div class="list-card flex-between mb-sm"><span>${escapeHtml(s.label)}</span><strong>${s.average}</strong></div>`)
      .join('');
    return;
  }

  if (type === 'line') {
    // Line progression per subtest over chronological tryouts
    const labels = analysis.chronological.map((t) => t.name || t.date);
    const datasets = analysis.subtestStats.map((st, idx) => ({
      label: st.short,
      data: analysis.chronological.map((to) => to.scores?.[st.key] ?? null),
      borderColor: PALETTE[idx % PALETTE.length],
      backgroundColor: PALETTE[idx % PALETTE.length],
      spanGaps: true,
      tension: 0.25
    }));

    chartRefs.subtest = new window.Chart(canvas, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: colors.text }, grid: { color: colors.grid } },
          y: { beginAtZero: true, ticks: { color: colors.text }, grid: { color: colors.grid } }
        },
        plugins: { legend: { position: 'bottom', labels: { color: colors.text } } }
      }
    });
    return;
  }

  const chartType = type === 'pie' ? 'pie' : 'bar';
  chartRefs.subtest = new window.Chart(canvas, {
    type: chartType,
    data: {
      labels: validStats.map((s) => s.short),
      datasets: [
        {
          label: 'Rata-rata Nilai',
          data: validStats.map((s) => s.average),
          backgroundColor: validStats.map((_, i) => PALETTE[i % PALETTE.length]),
          borderRadius: chartType === 'bar' ? 8 : 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales:
        chartType === 'bar'
          ? {
              x: { ticks: { color: colors.text }, grid: { color: colors.grid } },
              y: { beginAtZero: true, ticks: { color: colors.text }, grid: { color: colors.grid } }
            }
          : undefined,
      plugins: {
        legend: {
          display: chartType === 'pie',
          position: 'bottom',
          labels: { color: colors.text }
        }
      }
    }
  });
}

function renderDistributionDiagram(slot, distribution) {
  const type = progressState.distChartType;
  const items = distribution.items;
  const colors = getChartColors();

  if (type === 'piktogram') {
    slot.innerHTML = `
      <div class="piktogram-grid">
        <div class="text-xs text-muted">Setiap ⏱️ mewakili ~0.5 jam belajar.</div>
        ${items
          .map((it) => {
            const icons = Math.max(1, Math.min(20, Math.round(it.hours / 0.5)));
            return `
              <div class="piktogram-row">
                <div class="font-bold text-sm">${escapeHtml(it.icon)} ${escapeHtml(it.label)}</div>
                <div class="piktogram-icons">${'⏱️'.repeat(icons)}</div>
                <div class="font-bold text-sm">${formatHours(it.hours)}j</div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
    return;
  }

  slot.innerHTML = `<div class="chart-canvas-wrap" style="min-height:250px;"><canvas id="distChartCanvas"></canvas></div>`;
  const canvas = slot.querySelector('#distChartCanvas');

  if (typeof window.Chart !== 'function') {
    slot.innerHTML = items
      .map((it) => `<div class="list-card flex-between mb-sm"><span>${escapeHtml(it.label)}</span><strong>${formatHours(it.hours)} Jam</strong></div>`)
      .join('');
    return;
  }

  chartRefs.distribution = new window.Chart(canvas, {
    type: type === 'bar' ? 'bar' : 'pie',
    data: {
      labels: items.map((i) => i.label),
      datasets: [
        {
          label: 'Total Jam Belajar',
          data: items.map((i) => i.hours),
          backgroundColor: items.map((_, idx) => PALETTE[idx % PALETTE.length]),
          borderRadius: type === 'bar' ? 8 : 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales:
        type === 'bar'
          ? {
              x: { ticks: { color: colors.text }, grid: { color: colors.grid } },
              y: { beginAtZero: true, ticks: { color: colors.text }, grid: { color: colors.grid } }
            }
          : undefined,
      plugins: {
        legend: {
          display: type !== 'bar',
          position: 'bottom',
          labels: { color: colors.text }
        }
      }
    }
  });
}
