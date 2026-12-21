/**
 * BELAJARKU 5.0.0 — Reminders & Notification System
 * Uses Browser Notification API + Service Worker registration when available,
 * Web Audio chime + Vibration, Smart Daily Check, and WhatsApp-style in-app banner fallback.
 */

import { getLocalDateString, getReminderSettings, getStudyLogs } from './db.js';
import { escapeHtml, showToast } from './ui.js';

let schedulerInterval = null;
let lastFiredSlotKey = '';
let onNavigateCallback = null;

export function setNotificationNavigateHandler(fn) {
  onNavigateCallback = fn;
}

export function getNotificationPermissionInfo() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      supported: false,
      state: 'restricted',
      label: 'Dibatasi',
      badgeClass: 'badge-warning',
      detail: 'Browser atau mode perangkat ini tidak mendukung Notification API sistem.'
    };
  }

  if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    return {
      supported: false,
      state: 'restricted',
      label: 'Dibatasi',
      badgeClass: 'badge-warning',
      detail: 'Notifikasi sistem membutuhkan koneksi aman (HTTPS) atau localhost.'
    };
  }

  const perm = Notification.permission;
  if (perm === 'granted') {
    return {
      supported: true,
      state: 'granted',
      label: 'Diizinkan',
      badgeClass: 'badge-success',
      detail: 'Notifikasi sistem aktif dan siap digunakan.'
    };
  }
  if (perm === 'denied') {
    return {
      supported: true,
      state: 'denied',
      label: 'Diblokir',
      badgeClass: 'badge-danger',
      detail: 'Izin notifikasi diblokir di pengaturan browser. Aktifkan manual melalui ikon gembok/pengaturan situs browser.'
    };
  }
  return {
    supported: true,
    state: 'default',
    label: 'Belum Diizinkan',
    badgeClass: 'badge-warning',
    detail: 'Klik tombol "Aktifkan Izin Notifikasi" agar Belajarku dapat mengirim pengingat belajar.'
  };
}

export async function requestNotificationPermission() {
  const info = getNotificationPermissionInfo();
  if (!info.supported) {
    showToast(info.detail, 'warning', 'Izin Dibatasi');
    return info;
  }
  if (info.state === 'denied') {
    showToast(info.detail, 'error', 'Notifikasi Diblokir');
    return info;
  }

  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      showToast('Izin notifikasi berhasil diaktifkan!', 'success');
    } else if (result === 'denied') {
      showToast('Izin notifikasi ditolak oleh pengguna.', 'warning');
    } else {
      showToast('Permintaan izin notifikasi ditutup tanpa keputusan.', 'info');
    }
  } catch (err) {
    showToast('Gagal meminta izin notifikasi.', 'error');
  }
  return getNotificationPermissionInfo();
}

export function playReminderSoundAndVibrate(enableSoundVibrate = true) {
  if (!enableSoundVibrate) return;

  try {
    if ('vibrate' in navigator) {
      navigator.vibrate([180, 90, 180]);
    }
  } catch {}

  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq, startOffset, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(659.25, 0, 0.16); // E5
    playTone(880, 0.17, 0.24); // A5
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 650);
  } catch {}
}

export function showInAppReminderBanner({
  title = 'BELAJARKU — Pengingat Belajar',
  body = 'Jangan lupa catat progres belajar UTBK kamu hari ini!'
} = {}) {
  const root = document.getElementById('inAppReminderRoot');
  if (!root) return;

  root.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'wa-reminder-card';
  card.innerHTML = `
    <div class="wa-reminder-avatar">
      <img src="./assets/icon-192.svg" alt="BELAJARKU" width="42" height="42" />
    </div>
    <div style="flex:1;min-width:0;">
      <div class="flex-between">
        <strong style="font-size:0.88rem;">${escapeHtml(title)}</strong>
        <span class="text-xs text-muted">Baru saja</span>
      </div>
      <p class="text-sm text-secondary" style="margin:3px 0 8px;">${escapeHtml(body)}</p>
      <div class="btn-group">
        <button type="button" class="btn btn-primary btn-sm" id="waReminderGoBtn">Catat Sekarang</button>
        <button type="button" class="btn btn-secondary btn-sm" id="waReminderDismissBtn">Tutup</button>
      </div>
    </div>
  `;

  const dismiss = () => {
    if (card.parentNode) card.remove();
  };

  card.querySelector('#waReminderDismissBtn').addEventListener('click', dismiss);
  card.querySelector('#waReminderGoBtn').addEventListener('click', () => {
    dismiss();
    if (typeof onNavigateCallback === 'function') {
      onNavigateCallback('belajar-harian');
    } else {
      window.location.hash = '#belajar-harian';
    }
  });

  root.appendChild(card);
  setTimeout(dismiss, 10000);
}

/**
 * Send a real system notification via Service Worker (preferred) or Notification API.
 * Returns true if system notification dispatched, false if permission unavailable.
 */
export async function dispatchSystemNotification({
  title = 'BELAJARKU — Waktunya Belajar UTBK!',
  body = 'Belum ada catatan belajar hari ini. Yuk luangkan waktu belajar & catat progresmu!',
  tag = 'belajarku-reminder',
  soundVibrate = true,
  alsoShowInAppFallback = true
} = {}) {
  const perm = getNotificationPermissionInfo();
  if (perm.state !== 'granted') {
    return false;
  }

  playReminderSoundAndVibrate(soundVibrate);

  let dispatched = false;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.active) {
        reg.active.postMessage({
          type: 'SHOW_NOTIFICATION',
          title,
          body,
          tag,
          vibrate: soundVibrate,
          url: './index.html#belajar-harian'
        });
        dispatched = true;
      } else if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: './assets/icon-192.svg',
          badge: './assets/icon-192.svg',
          tag,
          vibrate: soundVibrate ? [180, 90, 180] : undefined
        });
        dispatched = true;
      }
    }
  } catch (err) {
    console.warn('SW notification fallback to window.Notification:', err);
  }

  if (!dispatched) {
    try {
      const notif = new Notification(title, {
        body,
        icon: './assets/icon-192.svg',
        tag
      });
      notif.onclick = () => {
        window.focus();
        if (typeof onNavigateCallback === 'function') {
          onNavigateCallback('belajar-harian');
        }
      };
      dispatched = true;
    } catch (err) {
      console.error('Notification error:', err);
    }
  }

  if (alsoShowInAppFallback && document.visibilityState === 'visible') {
    showInAppReminderBanner({ title, body });
  }

  return dispatched;
}

export async function testNotificationNow(soundVibrate = true) {
  const perm = getNotificationPermissionInfo();
  if (perm.state !== 'granted') {
    showToast(
      'Izin notifikasi belum aktif. Aktifkan izin notifikasi terlebih dahulu sebelum melakukan tes.',
      'warning',
      'Izin Diperlukan'
    );
    return false;
  }

  const ok = await dispatchSystemNotification({
    title: 'BELAJARKU — Tes Notifikasi Berhasil!',
    body: 'Notifikasi pengingat belajar aktif dan berjalan dengan baik.',
    tag: `belajarku-test-${Date.now()}`,
    soundVibrate,
    alsoShowInAppFallback: true
  });

  if (ok) {
    showToast('Notifikasi percobaan telah dikirim.', 'success');
  } else {
    showToast('Gagal menampilkan notifikasi sistem.', 'error');
  }
  return ok;
}

export function startDelayedNotificationTest(onTick, onComplete, soundVibrate = true) {
  const perm = getNotificationPermissionInfo();
  if (perm.state !== 'granted') {
    showToast(
      'Izin notifikasi belum diberikan. Aktifkan izin notifikasi terlebih dahulu untuk menjalankan tes 5 detik.',
      'warning',
      'Izin Diperlukan'
    );
    if (typeof onComplete === 'function') onComplete(false);
    return null;
  }

  let remaining = 5;
  if (typeof onTick === 'function') onTick(remaining);

  const timer = setInterval(async () => {
    remaining--;
    if (remaining > 0) {
      if (typeof onTick === 'function') onTick(remaining);
    } else {
      clearInterval(timer);
      const ok = await dispatchSystemNotification({
        title: 'BELAJARKU — Tes 5 Detik Selesai!',
        body: 'Pengingat belajar kamu tetap muncul meskipun tab sempat diminimize.',
        tag: `belajarku-delay-${Date.now()}`,
        soundVibrate,
        alsoShowInAppFallback: true
      });
      if (typeof onComplete === 'function') onComplete(ok);
    }
  }, 1000);

  return timer;
}

/**
 * Periodic local reminder evaluator (runs while app/browser session is open).
 * Smart mode skips notification if user already logged a study activity today.
 */
async function evaluateScheduledReminders() {
  try {
    const settings = await getReminderSettings();
    if (!settings || !settings.times || !settings.times.length) return;

    const now = new Date();
    const dayIdx = now.getDay(); // 0=Min .. 6=Sab
    if (!settings.days.includes(dayIdx)) return;

    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const currentHM = `${hh}:${mm}`;
    if (!settings.times.includes(currentHM)) return;

    const todayStr = getLocalDateString(now);
    const slotKey = `${todayStr}_${currentHM}`;
    if (lastFiredSlotKey === slotKey) return;
    lastFiredSlotKey = slotKey;

    if (settings.smartMode) {
      const logs = await getStudyLogs();
      const studiedToday = logs.some((l) => l.date === todayStr);
      if (studiedToday) {
        return; // Smart mode: skip because already logged today
      }
    }

    const perm = getNotificationPermissionInfo();
    const title = `BELAJARKU — Pengingat Belajar (${currentHM})`;
    const body = settings.smartMode
      ? 'Kamu belum mencatat progres belajar hari ini. Yuk mulai belajar dan catat sekarang!'
      : 'Sudah masuk jadwal belajar kamu! Jangan lupa catat aktivitas belajarmu.';

    if (perm.state === 'granted') {
      await dispatchSystemNotification({
        title,
        body,
        tag: `belajarku-sched-${slotKey}`,
        soundVibrate: Boolean(settings.soundVibrate),
        alsoShowInAppFallback: true
      });
    } else {
      // Honest in-app fallback if browser permission isn't granted
      playReminderSoundAndVibrate(Boolean(settings.soundVibrate));
      showInAppReminderBanner({ title, body });
    }
  } catch (err) {
    console.error('Reminder check error:', err);
  }
}

export function initNotificationScheduler() {
  if (schedulerInterval) clearInterval(schedulerInterval);
  // Check every 20 seconds so HH:MM match is never missed
  schedulerInterval = setInterval(evaluateScheduledReminders, 20000);
  // Also listen to SW click navigation messages
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'NAVIGATE_FROM_NOTIFICATION') {
        if (typeof onNavigateCallback === 'function') {
          onNavigateCallback('belajar-harian');
        }
      }
    });
  }
}
