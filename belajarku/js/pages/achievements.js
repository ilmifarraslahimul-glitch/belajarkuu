/**
 * BELAJARKU 5.0.0 — Halaman Pencapaian
 * Gamification milestones (Streak, Sessions, UTBK & INTEN Tryouts,
 * Score 500–900, Materials & Questions) + Custom Achievements CRUD.
 */

import {
  deleteCustomAchievement,
  getCustomAchievements,
  saveCustomAchievement
} from '../db.js';
import { evaluateAchievements } from '../stats.js';
import {
  checkAndNotifyAchievements,
  closeModal,
  confirmDialog,
  escapeHtml,
  openModal,
  showAchievementUnlockedModal,
  showToast
} from '../ui.js';

export const CUSTOM_ACHIEVEMENT_TYPES = [
  { value: 'sessions', label: 'Jumlah Sesi Belajar' },
  { value: 'streak', label: 'Streak Belajar (Hari)' },
  { value: 'hours', label: 'Total Jam Belajar' },
  { value: 'questions', label: 'Total Soal Dikerjakan' },
  { value: 'utbk_count', label: 'Jumlah Tryout UTBK' },
  { value: 'inten_count', label: 'Jumlah Tryout INTEN' },
  { value: 'utbk_score', label: 'Skor Tertinggi Tryout UTBK' },
  { value: 'materials', label: 'Materi / Bab Dituntaskan' },
  { value: 'mistakes_reviewed', label: 'Soal Dicatat di Bank Kesalahan' }
];

const EMOJI_SUGGESTIONS = ['🏅', '🏆', '🎯', '🔥', '🚀', '💎', '📚', '🎓', '⚡', '🌟', '👑', '🧠'];

let achFilterStatus = 'all'; // 'all' | 'unlocked' | 'locked'

export async function renderAchievementsPage(container) {
  const { evaluated, newlyUnlocked } = await evaluateAchievements();

  if (newlyUnlocked.length > 0) {
    setTimeout(() => showAchievementUnlockedModal(newlyUnlocked), 220);
  }

  const unlockedCount = evaluated.filter((a) => a.unlocked).length;
  const totalCount = evaluated.length;
  const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  // Group achievements by category
  const filtered = evaluated.filter((a) => {
    if (achFilterStatus === 'unlocked') return a.unlocked;
    if (achFilterStatus === 'locked') return !a.unlocked;
    return true;
  });

  const categories = [...new Set(filtered.map((a) => a.category))];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h2 class="page-title">Pencapaian</h2>
        <p class="page-desc">Bangun konsistensi dan kumpulkan seluruh lencana pencapaian menuju PTN impianmu.</p>
      </div>
      <button type="button" class="btn btn-primary" id="achAddCustomBtn">+ Pencapaian Custom</button>
    </div>

    <!-- Summary Progress Banner -->
    <section class="card mb-md">
      <div class="flex-between flex-wrap mb-sm">
        <div>
          <h3 class="card-title">🏆 Progres Pencapaian Kamu</h3>
          <p class="card-subtitle">${unlockedCount} dari ${totalCount} pencapaian telah terbuka (${pct}%)</p>
        </div>
        <div class="mode-switcher" role="tablist" aria-label="Filter Status Pencapaian">
          <button type="button" class="mode-tab ${achFilterStatus === 'all' ? 'active' : ''}" data-ach-filter="all">Semua (${totalCount})</button>
          <button type="button" class="mode-tab ${achFilterStatus === 'unlocked' ? 'active' : ''}" data-ach-filter="unlocked">Tercapai (${unlockedCount})</button>
          <button type="button" class="mode-tab ${achFilterStatus === 'locked' ? 'active' : ''}" data-ach-filter="locked">Belum Tercapai (${totalCount - unlockedCount})</button>
        </div>
      </div>
      <div class="progress-bar-wrap">
        <div class="progress-bar-fill" style="width:${pct}%;"></div>
      </div>
    </section>

    <!-- Categorized Achievements -->
    ${
      categories.length === 0
        ? `
        <div class="empty-state">
          <div class="empty-state-icon">🏅</div>
          <p style="margin:0;">Tidak ada pencapaian pada kategori status ini.</p>
        </div>
      `
        : categories
            .map((cat) => {
              const items = filtered.filter((a) => a.category === cat);
              return `
                <section class="mb-md">
                  <h3 class="section-title">${escapeHtml(cat)}</h3>
                  <div class="achievement-grid">
                    ${items
                      .map(
                        (item) => `
                        <article class="achievement-card ${item.unlocked ? 'unlocked' : 'locked'}">
                          <div class="achievement-icon" aria-hidden="true">${escapeHtml(item.icon)}</div>
                          <div style="flex:1;min-width:0;">
                            <div class="flex-between gap-xs" style="align-items:flex-start;">
                              <strong style="font-size:0.96rem;">${escapeHtml(item.title)}</strong>
                              <span class="badge ${item.unlocked ? 'badge-success' : 'badge-neutral'}">
                                ${item.unlocked ? '✓ Tercapai' : '🔒 Belum Tercapai'}
                              </span>
                            </div>
                            <p class="text-xs text-secondary" style="margin:5px 0 8px;">${escapeHtml(item.description)}</p>
                            <div class="progress-bar-wrap" style="height:8px;">
                              <div class="progress-bar-fill" style="width:${item.progressPercent}%;"></div>
                            </div>
                            <div class="flex-between text-xs text-muted mt-sm">
                              <span>Progres: ${Math.min(item.currentValue, item.target)} / ${item.target}</span>
                              <span>${item.progressPercent}%</span>
                            </div>
                            ${
                              item.isCustom
                                ? `
                                <div class="btn-group mt-sm">
                                  <button type="button" class="btn btn-sm btn-outline" data-edit-custom="${item.rawId}">Edit</button>
                                  <button type="button" class="btn btn-sm btn-soft-danger" data-del-custom="${item.rawId}">Hapus</button>
                                </div>
                              `
                                : ''
                            }
                          </div>
                        </article>
                      `
                      )
                      .join('')}
                  </div>
                </section>
              `;
            })
            .join('')
    }
  `;

  container.querySelectorAll('[data-ach-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      achFilterStatus = btn.dataset.achFilter;
      renderAchievementsPage(container);
    });
  });

  container.querySelector('#achAddCustomBtn').addEventListener('click', () => {
    openCustomAchievementModal(null, () => renderAchievementsPage(container));
  });

  container.querySelectorAll('[data-edit-custom]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const customs = await getCustomAchievements();
      const target = customs.find((c) => c.id === btn.dataset.editCustom);
      if (target) {
        openCustomAchievementModal(target, () => renderAchievementsPage(container));
      }
    });
  });

  container.querySelectorAll('[data-del-custom]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Hapus Pencapaian',
        message: 'Apakah kamu yakin ingin menghapus pencapaian custom ini?',
        confirmText: 'Ya, Hapus',
        cancelText: 'Batal',
        danger: true
      });
      if (!ok) return;
      try {
        await deleteCustomAchievement(btn.dataset.delCustom);
        showToast('Pencapaian custom berhasil dihapus.', 'success');
        renderAchievementsPage(container);
      } catch {
        showToast('Gagal menghapus pencapaian custom.', 'error');
      }
    });
  });
}

export function openCustomAchievementModal(existing = null, onSaved) {
  const isEdit = Boolean(existing);
  openModal({
    title: isEdit ? 'Edit Pencapaian Custom' : 'Tambah Pencapaian Custom',
    size: 'md',
    bodyHtml: `
      <form id="customAchForm" class="form-grid">
        <div class="form-group full-width">
          <label class="form-label" for="cachName">Nama Pencapaian *</label>
          <input type="text" id="cachName" class="form-input" placeholder="Contoh: Pejuang 1000 Soal UTBK" value="${escapeHtml(existing?.name || '')}" required />
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="cachDesc">Deskripsi</label>
          <textarea id="cachDesc" class="form-textarea" style="min-height:68px;" placeholder="Deskripsi target yang ingin dicapai...">${escapeHtml(existing?.description || '')}</textarea>
        </div>

        <div class="form-group">
          <label class="form-label" for="cachType">Jenis Pencapaian *</label>
          <select id="cachType" class="form-select" required>
            ${CUSTOM_ACHIEVEMENT_TYPES.map(
              (t) =>
                `<option value="${t.value}" ${existing?.type === t.value ? 'selected' : ''}>${escapeHtml(t.label)}</option>`
            ).join('')}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="cachTarget">Target Angka *</label>
          <input type="number" min="1" step="1" id="cachTarget" class="form-input" value="${existing ? existing.targetValue : 10}" required />
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="cachIcon">Ikon / Emoji</label>
          <input type="text" id="cachIcon" class="form-input" maxlength="8" value="${escapeHtml(existing?.icon || '🏅')}" />
          <div class="flex flex-wrap gap-xs mt-sm">
            ${EMOJI_SUGGESTIONS.map(
              (em) => `<button type="button" class="btn btn-sm btn-secondary cach-emoji-pick" data-emoji="${em}">${em}</button>`
            ).join('')}
          </div>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="cachCancelBtn">Batal</button>
      <button type="button" class="btn btn-primary" id="cachSaveBtn">Simpan</button>
    `,
    onMount: (root) => {
      const iconInput = root.querySelector('#cachIcon');
      root.querySelectorAll('.cach-emoji-pick').forEach((btn) => {
        btn.addEventListener('click', () => {
          iconInput.value = btn.dataset.emoji;
        });
      });

      root.querySelector('#cachCancelBtn').addEventListener('click', closeModal);
      root.querySelector('#cachSaveBtn').addEventListener('click', async () => {
        const name = root.querySelector('#cachName').value.trim();
        const description = root.querySelector('#cachDesc').value.trim();
        const type = root.querySelector('#cachType').value;
        const targetRaw = root.querySelector('#cachTarget').value;
        const icon = iconInput.value.trim() || '🏅';

        if (!name) {
          showToast('Nama pencapaian harus diisi.', 'warning', 'Validasi Formulir');
          return;
        }
        const targetValue = Number(targetRaw);
        if (!targetRaw || Number.isNaN(targetValue) || targetValue < 1) {
          showToast('Target angka minimal adalah 1.', 'warning', 'Validasi Formulir');
          return;
        }

        try {
          await saveCustomAchievement({
            id: existing?.id,
            name,
            description,
            type,
            targetValue,
            icon
          });
          closeModal();
          showToast(
            isEdit ? 'Pencapaian custom diperbarui!' : 'Pencapaian custom berhasil ditambahkan!',
            'success'
          );
          if (typeof onSaved === 'function') await onSaved();
          await checkAndNotifyAchievements();
        } catch {
          showToast('Gagal menyimpan pencapaian custom.', 'error');
        }
      });
    }
  });
}
