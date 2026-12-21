/**
 * BELAJARKU 5.0.0 — Full Backup & Restore System (JSON)
 * Exports and imports all database stores including photos, settings,
 * profile, logs, mistakes, UTBK & INTEN tryouts, achievements, and preferences.
 */

import {
  getAllDatabaseData,
  getLocalDateString,
  prefs,
  restoreDatabaseData
} from './db.js';
import { calculateStreak } from './stats.js';
import { closeModal, escapeHtml, openModal, showToast } from './ui.js';

const BACKUP_APP_NAME = 'BELAJARKU';
const BACKUP_SCHEMA_VERSION = 1;

export async function exportDataToJson() {
  try {
    const dbData = await getAllDatabaseData();
    const streakInfo = calculateStreak(dbData.studyLogs || []);

    const payload = {
      appName: BACKUP_APP_NAME,
      appVersion: '5.0.0',
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      metadata: {
        studyLogsCount: dbData.studyLogs.length,
        photosCount: dbData.photos.length,
        mistakesCount: dbData.mistakes.length,
        tryoutsUtbkCount: dbData.tryoutsUtbk.length,
        tryoutsIntenCount: dbData.tryoutsInten.length,
        subjectsCount: dbData.subjects.length,
        customAchievementsCount: dbData.customAchievements.length,
        currentStreak: streakInfo.currentStreak,
        longestStreak: streakInfo.longestStreak
      },
      preferences: {
        theme: prefs.getTheme(),
        sidebarCollapsed: prefs.isSidebarCollapsed()
      },
      data: dbData
    };

    const jsonString = JSON.stringify(payload, null, 2);
    const sizeMB = jsonString.length / (1024 * 1024);

    if (sizeMB > 25) {
      showToast(
        `Ukuran backup cukup besar (${sizeMB.toFixed(1)} MB) karena banyak foto dokumentasi. Proses unduh mungkin memerlukan beberapa detik.`,
        'warning',
        'Ukuran Backup Besar'
      );
    }

    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `belajarku-backup-${getLocalDateString()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    showToast(
      `Backup berhasil diekspor (${sizeMB.toFixed(2)} MB, termasuk ${dbData.photos.length} foto).`,
      'success',
      'Export Berhasil'
    );
    return true;
  } catch (err) {
    console.error('Export error:', err);
    showToast(
      'Gagal mengekspor data backup. Pastikan memori perangkat mencukupi.',
      'error',
      'Export Gagal'
    );
    return false;
  }
}

export function validateBackupObject(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, reason: 'Isi file bukan objek JSON yang valid.' };
  }
  if (parsed.appName !== BACKUP_APP_NAME) {
    return {
      valid: false,
      reason: 'File JSON ini bukan file backup resmi dari aplikasi BELAJARKU.'
    };
  }
  if (typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion > BACKUP_SCHEMA_VERSION) {
    return {
      valid: false,
      reason: `Versi skema backup (${parsed.schemaVersion}) tidak kompatibel dengan versi aplikasi saat ini.`
    };
  }
  if (!parsed.data || typeof parsed.data !== 'object') {
    return { valid: false, reason: 'Struktur data backup tidak lengkap (bagian "data" hilang).' };
  }

  const requiredArrays = [
    'subjects',
    'studyLogs',
    'photos',
    'mistakes',
    'tryoutsUtbk',
    'tryoutsInten'
  ];
  for (const key of requiredArrays) {
    if (parsed.data[key] !== undefined && !Array.isArray(parsed.data[key])) {
      return {
        valid: false,
        reason: `Format data "${key}" tidak valid pada file backup.`
      };
    }
  }

  return { valid: true };
}

export function handleImportJsonFile(file, onAfterRestore) {
  if (!file) return;

  if (!/\.json$/i.test(file.name) && file.type !== 'application/json') {
    showToast('Pilih file backup dengan format .json yang valid.', 'warning', 'Format Salah');
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    let parsed;
    try {
      parsed = JSON.parse(String(reader.result || ''));
    } catch {
      showToast('File tidak dapat dibaca sebagai JSON yang valid.', 'error', 'File Rusak');
      return;
    }

    const validation = validateBackupObject(parsed);
    if (!validation.valid) {
      showToast(validation.reason, 'error', 'Validasi Backup Gagal');
      return;
    }

    const d = parsed.data;
    const exportedLabel = parsed.exportedAt
      ? new Date(parsed.exportedAt).toLocaleString('id-ID')
      : 'Tidak diketahui';

    openModal({
      title: 'Konfirmasi Import Data',
      size: 'md',
      closeOnBackdrop: false,
      bodyHtml: `
        <p style="margin-top:0;">File backup tervalidasi. Periksa ringkasan data yang akan dipulihkan:</p>
        <div class="list-card mb-md">
          <div class="text-sm"><strong>Aplikasi:</strong> ${escapeHtml(parsed.appName)} v${escapeHtml(parsed.appVersion || '-')}</div>
          <div class="text-sm"><strong>Tanggal Backup:</strong> ${escapeHtml(exportedLabel)}</div>
          <div class="text-sm"><strong>Profil:</strong> ${escapeHtml(d.profile?.name || 'Belum diatur')} (${escapeHtml(d.profile?.university || '-')})</div>
          <hr style="border:none;border-top:1px solid var(--border-color);margin:10px 0;" />
          <div class="grid-2" style="gap:6px;font-size:0.84rem;">
            <div>📘 Log Belajar: <strong>${(d.studyLogs || []).length}</strong></div>
            <div>🖼️ Foto Dokumentasi: <strong>${(d.photos || []).length}</strong></div>
            <div>⚠️ Bank Kesalahan: <strong>${(d.mistakes || []).length}</strong></div>
            <div>🎓 Tryout UTBK: <strong>${(d.tryoutsUtbk || []).length}</strong></div>
            <div>🧪 Tryout INTEN: <strong>${(d.tryoutsInten || []).length}</strong></div>
            <div>🏆 Pencapaian Custom: <strong>${(d.customAchievements || []).length}</strong></div>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Metode Pemulihan</label>
          <label class="checkbox-row">
            <input type="radio" name="importMode" value="replace" checked />
            <span><strong>Ganti Seluruh Data</strong> — Hapus data lama dan pulihkan persis seperti file backup.</span>
          </label>
          <label class="checkbox-row">
            <input type="radio" name="importMode" value="merge" />
            <span><strong>Gabungkan Data (Merge)</strong> — Pertahankan data saat ini dan tambahkan/perbarui dari backup.</span>
          </label>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="importCancelBtn">Batal</button>
        <button type="button" class="btn btn-primary" id="importConfirmBtn">Pulihkan Data Sekarang</button>
      `,
      onMount: (root) => {
        root.querySelector('#importCancelBtn').addEventListener('click', closeModal);
        root.querySelector('#importConfirmBtn').addEventListener('click', async () => {
          const mode = root.querySelector('input[name="importMode"]:checked')?.value || 'replace';
          const btn = root.querySelector('#importConfirmBtn');
          btn.disabled = true;
          btn.textContent = 'Memulihkan...';

          try {
            await restoreDatabaseData(
              {
                ...d,
                preferences: parsed.preferences
              },
              mode
            );
            closeModal();
            showToast('Data backup berhasil dipulihkan!', 'success', 'Import Berhasil');
            if (typeof onAfterRestore === 'function') {
              onAfterRestore();
            }
          } catch (err) {
            console.error('Import restore error:', err);
            btn.disabled = false;
            btn.textContent = 'Pulihkan Data Sekarang';
            showToast('Terjadi kesalahan saat menulis data ke database lokal.', 'error');
          }
        });
      }
    });
  };

  reader.onerror = () => {
    showToast('Gagal membaca file dari perangkat.', 'error');
  };

  reader.readAsText(file);
}
