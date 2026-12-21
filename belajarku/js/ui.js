/**
 * BELAJARKU 5.0.0 — Shared UI Utilities
 * Modals, Toasts, Confirm Dialogs, Achievement Celebration,
 * Image Processing (JPG/JPEG/PNG/WebP), and Zoom/Pan Photo Gallery Lightbox.
 */

import { savePhotoRecord } from './db.js';
import { evaluateAchievements } from './stats.js';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDateIndo(dateStr) {
  if (!dateStr) return '-';
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export function formatDateLongIndo(dateStr) {
  if (!dateStr) return '-';
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

/* ==========================================================================
   Toast Notifications
   ========================================================================== */
export function showToast(message, type = 'info', title = '') {
  const root = document.getElementById('toastRoot');
  if (!root) return;

  const icons = {
    success: '✅',
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  const defaultTitles = {
    success: 'Berhasil',
    error: 'Terjadi Kesalahan',
    warning: 'Perhatian',
    info: 'Informasi'
  };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span aria-hidden="true">${icons[type] || icons.info}</span>
    <div style="flex:1;min-width:0;">
      <div class="font-bold" style="font-size:0.86rem;">${escapeHtml(title || defaultTitles[type] || 'Info')}</div>
      <div class="text-sm text-secondary" style="margin-top:2px;word-break:break-word;">${escapeHtml(message)}</div>
    </div>
    <button type="button" class="icon-btn" style="width:26px;height:26px;border:none;" aria-label="Tutup notifikasi">✕</button>
  `;

  const removeToast = () => {
    if (!toast.parentNode) return;
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(18px)';
    toast.style.transition = 'all 180ms ease';
    setTimeout(() => toast.remove(), 180);
  };

  toast.querySelector('button').addEventListener('click', removeToast);
  root.appendChild(toast);
  setTimeout(removeToast, 4200);
}

/* ==========================================================================
   Accessible Modal System
   ========================================================================== */
let activeModalCleanup = null;

export function closeModal() {
  const root = document.getElementById('modalRoot');
  if (!root) return;
  if (activeModalCleanup) {
    activeModalCleanup();
    activeModalCleanup = null;
  }
  root.classList.remove('active');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
}

export function openModal({
  title = '',
  bodyHtml = '',
  footerHtml = '',
  size = 'md',
  closeOnBackdrop = true,
  onMount = null
}) {
  const root = document.getElementById('modalRoot');
  if (!root) return;

  closeModal();
  const prevFocused = document.activeElement;

  root.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop></div>
    <div class="modal-dialog ${size === 'lg' ? 'modal-lg' : ''}" role="dialog" aria-modal="true" aria-labelledby="modalTitleText">
      <div class="modal-header">
        <h2 id="modalTitleText" class="modal-title">${escapeHtml(title)}</h2>
        <button type="button" class="icon-btn" data-modal-close aria-label="Tutup dialog">✕</button>
      </div>
      <div class="modal-body" id="modalBodySlot">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer" id="modalFooterSlot">${footerHtml}</div>` : ''}
    </div>
  `;

  root.classList.add('active');
  root.setAttribute('aria-hidden', 'false');

  const handleKey = (e) => {
    if (e.key === 'Escape') {
      closeModal();
    }
  };
  document.addEventListener('keydown', handleKey);

  root.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
  if (closeOnBackdrop) {
    root.querySelector('[data-modal-backdrop]')?.addEventListener('click', closeModal);
  }

  activeModalCleanup = () => {
    document.removeEventListener('keydown', handleKey);
    if (prevFocused && typeof prevFocused.focus === 'function') {
      try {
        prevFocused.focus();
      } catch {}
    }
  };

  if (typeof onMount === 'function') {
    onMount(root);
  }

  const firstFocusable = root.querySelector('input, select, textarea, button:not([data-modal-close])');
  if (firstFocusable) {
    setTimeout(() => firstFocusable.focus(), 40);
  }
  return root;
}

export function confirmDialog({
  title = 'Konfirmasi',
  message = 'Apakah kamu yakin?',
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  danger = false
}) {
  return new Promise((resolve) => {
    let resolved = false;
    const finish = (val) => {
      if (resolved) return;
      resolved = true;
      closeModal();
      resolve(val);
    };

    openModal({
      title,
      bodyHtml: `<p style="margin:0;font-size:0.96rem;line-height:1.6;">${escapeHtml(message)}</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="confirmCancelBtn">${escapeHtml(cancelText)}</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirmOkBtn">${escapeHtml(confirmText)}</button>
      `,
      closeOnBackdrop: false,
      onMount: (root) => {
        root.querySelector('#confirmCancelBtn').addEventListener('click', () => finish(false));
        root.querySelector('#confirmOkBtn').addEventListener('click', () => finish(true));
        root.querySelector('[data-modal-close]').addEventListener('click', () => finish(false));
      }
    });
  });
}

/* ==========================================================================
   Achievement Celebration Modal & Trigger
   ========================================================================== */
export function showAchievementUnlockedModal(items = []) {
  if (!items.length) return;

  const listHtml = items
    .map(
      (item) => `
      <div class="list-card flex items-center gap-sm" style="text-align:left;margin-top:10px;">
        <span style="font-size:2rem;flex-shrink:0;">${escapeHtml(item.icon || '🏆')}</span>
        <div>
          <div class="font-bold">${escapeHtml(item.title)}</div>
          <div class="text-xs text-muted">${escapeHtml(item.description)}</div>
        </div>
      </div>
    `
    )
    .join('');

  openModal({
    title: 'Pencapaian Baru Terbuka!',
    bodyHtml: `
      <div class="celebration-box">
        <div class="celebration-trophy" aria-hidden="true">🏆</div>
        <h3 style="margin:10px 0 6px;font-size:1.35rem;font-weight:800;">Pencapaian Hebat</h3>
        <p style="margin:0 0 8px;font-size:0.98rem;">"Kamu berhasil mencapai target belajar baru!"</p>
        <span class="badge badge-success" style="margin-bottom:12px;">Target Tercapai • Terus Pertahankan!</span>
        ${listHtml}
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-primary btn-lg" id="celebrationContinueBtn" style="width:100%;">
        Luar Biasa, Lanjutkan!
      </button>
    `,
    onMount: (root) => {
      root.querySelector('#celebrationContinueBtn').addEventListener('click', closeModal);
    }
  });
}

export async function checkAndNotifyAchievements() {
  try {
    const { newlyUnlocked } = await evaluateAchievements();
    if (newlyUnlocked.length > 0) {
      setTimeout(() => {
        showAchievementUnlockedModal(newlyUnlocked);
      }, 280);
    }
    return newlyUnlocked;
  } catch (err) {
    console.error('Achievement evaluation failed:', err);
    return [];
  }
}

/* ==========================================================================
   Image Validation, Compression & Storage (JPG, JPEG, PNG, WebP)
   ========================================================================== */
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(dataUrl, mimeType, maxDimension = 1440, quality = 0.82) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width <= maxDimension && height <= maxDimension && dataUrl.length < 450_000) {
        resolve({ dataUrl, mimeType });
        return;
      }
      if (width > height && width > maxDimension) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else if (height > maxDimension) {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const outMime = mimeType === 'image/png' ? 'image/png' : 'image/webp';
      let result = canvas.toDataURL(outMime, quality);
      if (!result || result === 'data:,') {
        result = canvas.toDataURL('image/jpeg', quality);
      }
      resolve({ dataUrl: result, mimeType: outMime });
    };
    img.onerror = () => resolve({ dataUrl, mimeType });
    img.src = dataUrl;
  });
}

export async function validateAndStoreImageFiles(fileList, maxCount = 10) {
  const files = Array.from(fileList || []).slice(0, maxCount);
  const savedPhotos = [];

  for (const file of files) {
    const extValid = /\.(jpe?g|png|webp)$/i.test(file.name || '');
    const mimeValid = ALLOWED_IMAGE_TYPES.includes((file.type || '').toLowerCase());
    if (!mimeValid && !extValid) {
      showToast(
        `File "${file.name}" tidak didukung. Gunakan format JPG, JPEG, PNG, atau WebP.`,
        'warning',
        'Format Tidak Didukung'
      );
      continue;
    }

    if (file.size > 15 * 1024 * 1024) {
      showToast(`File "${file.name}" melebihi batas 15 MB.`, 'warning', 'Ukuran Terlalu Besar');
      continue;
    }

    try {
      const rawUrl = await readFileAsDataUrl(file);
      const { dataUrl, mimeType } = await compressImageDataUrl(rawUrl, file.type || 'image/jpeg');
      const record = await savePhotoRecord({
        dataUrl,
        mimeType,
        name: file.name || 'dokumentasi.webp',
        size: dataUrl.length
      });
      savedPhotos.push(record);
    } catch (err) {
      showToast(`Gagal memproses gambar "${file.name}".`, 'error');
    }
  }

  return savedPhotos;
}

export async function readSingleLogoDataUrl(file) {
  if (!file) return null;
  const extValid = /\.(jpe?g|png|webp|svg)$/i.test(file.name || '');
  const mimeValid =
    ALLOWED_IMAGE_TYPES.includes((file.type || '').toLowerCase()) || file.type === 'image/svg+xml';
  if (!mimeValid && !extValid) {
    showToast('Logo harus berformat JPG, JPEG, PNG, WebP, atau SVG.', 'warning');
    return null;
  }
  const rawUrl = await readFileAsDataUrl(file);
  if (file.type === 'image/svg+xml') return rawUrl;
  const { dataUrl } = await compressImageDataUrl(rawUrl, file.type || 'image/png', 400, 0.88);
  return dataUrl;
}

/* ==========================================================================
   Interactive Photo Gallery Lightbox (Zoom & Drag / Pan)
   ========================================================================== */
let lightboxInitialized = false;
let lbState = {
  photos: [],
  index: 0,
  scale: 1,
  tx: 0,
  ty: 0,
  dragging: false,
  startX: 0,
  startY: 0
};

function updateLightboxTransform() {
  const img = document.getElementById('lightboxImage');
  if (!img) return;
  img.style.transform = `translate(${lbState.tx}px, ${lbState.ty}px) scale(${lbState.scale})`;
}

function renderLightboxSlide() {
  const img = document.getElementById('lightboxImage');
  const caption = document.getElementById('lightboxCaption');
  const counter = document.getElementById('lbCounter');
  const prevBtn = document.getElementById('lbPrevBtn');
  const nextBtn = document.getElementById('lbNextBtn');

  const current = lbState.photos[lbState.index];
  if (!current || !img) return;

  lbState.scale = 1;
  lbState.tx = 0;
  lbState.ty = 0;
  img.src = current.src || current.dataUrl || '';
  caption.textContent = current.caption || current.name || 'Foto Dokumentasi';
  counter.textContent = `${lbState.index + 1} / ${lbState.photos.length}`;
  prevBtn.disabled = lbState.photos.length <= 1;
  nextBtn.disabled = lbState.photos.length <= 1;
  updateLightboxTransform();
}

export function closeLightbox() {
  const root = document.getElementById('lightboxRoot');
  if (!root) return;
  root.classList.add('hidden');
  lbState.photos = [];
}

function initLightboxEvents() {
  if (lightboxInitialized) return;
  lightboxInitialized = true;

  const root = document.getElementById('lightboxRoot');
  const viewport = document.getElementById('lightboxViewport');
  if (!root || !viewport) return;

  root.querySelectorAll('[data-lightbox-close]').forEach((el) => {
    el.addEventListener('click', closeLightbox);
  });
  document.getElementById('lbCloseBtn')?.addEventListener('click', closeLightbox);

  document.getElementById('lbPrevBtn')?.addEventListener('click', () => {
    if (!lbState.photos.length) return;
    lbState.index = (lbState.index - 1 + lbState.photos.length) % lbState.photos.length;
    renderLightboxSlide();
  });

  document.getElementById('lbNextBtn')?.addEventListener('click', () => {
    if (!lbState.photos.length) return;
    lbState.index = (lbState.index + 1) % lbState.photos.length;
    renderLightboxSlide();
  });

  document.getElementById('lbZoomInBtn')?.addEventListener('click', () => {
    lbState.scale = Math.min(4, Number((lbState.scale + 0.35).toFixed(2)));
    updateLightboxTransform();
  });

  document.getElementById('lbZoomOutBtn')?.addEventListener('click', () => {
    lbState.scale = Math.max(0.5, Number((lbState.scale - 0.35).toFixed(2)));
    if (lbState.scale <= 1) {
      lbState.tx = 0;
      lbState.ty = 0;
    }
    updateLightboxTransform();
  });

  document.getElementById('lbResetBtn')?.addEventListener('click', () => {
    lbState.scale = 1;
    lbState.tx = 0;
    lbState.ty = 0;
    updateLightboxTransform();
  });

  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      lbState.scale = Math.min(4.5, Math.max(0.5, Number((lbState.scale + delta).toFixed(2))));
      updateLightboxTransform();
    },
    { passive: false }
  );

  // Mouse & Touch Drag/Pan
  const startDrag = (clientX, clientY) => {
    lbState.dragging = true;
    lbState.startX = clientX - lbState.tx;
    lbState.startY = clientY - lbState.ty;
  };
  const moveDrag = (clientX, clientY) => {
    if (!lbState.dragging) return;
    lbState.tx = clientX - lbState.startX;
    lbState.ty = clientY - lbState.startY;
    updateLightboxTransform();
  };
  const endDrag = () => {
    lbState.dragging = false;
  };

  viewport.addEventListener('mousedown', (e) => startDrag(e.clientX, e.clientY));
  window.addEventListener('mousemove', (e) => moveDrag(e.clientX, e.clientY));
  window.addEventListener('mouseup', endDrag);

  viewport.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 1) {
        startDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );
  viewport.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length === 1 && lbState.dragging) {
        e.preventDefault();
        moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: false }
  );
  viewport.addEventListener('touchend', endDrag);

  document.addEventListener('keydown', (e) => {
    if (root.classList.contains('hidden')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') document.getElementById('lbPrevBtn')?.click();
    if (e.key === 'ArrowRight') document.getElementById('lbNextBtn')?.click();
  });
}

export function openLightbox(photos = [], startIndex = 0) {
  const valid = photos.filter((p) => p && (p.src || p.dataUrl));
  if (!valid.length) return;
  initLightboxEvents();
  lbState.photos = valid;
  lbState.index = Math.min(Math.max(0, startIndex), valid.length - 1);
  document.getElementById('lightboxRoot')?.classList.remove('hidden');
  renderLightboxSlide();
}
