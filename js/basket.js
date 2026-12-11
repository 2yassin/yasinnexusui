/**
 * basket.js - Collection Basket Management, Visual Mini-Preview Drawer, and Bundle Export
 * Unified State Management with updateGlobalCounter()
 */

import { generateBundleHTML, generateSingleItemHTML, downloadHTMLFile, downloadTextFile } from './generator.js';
import { registerIconifyStyle } from './iconify-lib.js';
import { showToast, showConfirmModal, openModal } from './modal.js';

const STORAGE_KEY = 'nexusui_selected_items';
let selectedItems = [];
let allItemsRef = [];
const MAX_IMPORT_ITEMS = 300;
const MAX_IMPORT_BYTES = 3 * 1024 * 1024;

const navBasketBtn = document.getElementById('navBasketBtn');
const navBasketBadge = document.getElementById('navBasketBadge');
const drawerOverlay = document.getElementById('drawerOverlay');
const drawerClose = document.getElementById('drawerClose');
const basketList = document.getElementById('basketList');
const bundleDownloadBtn = document.getElementById('bundleDownloadBtn');
const bundleCopyCssBtn = document.getElementById('bundleCopyCssBtn');
const clearBasketBtn = document.getElementById('clearBasketBtn');

// Mobile Floating Bottom Dock Elements (Directive v2.3)
const floatingBasketDock = document.getElementById('floatingBasketDock');
const openBottomBasketBtn = document.getElementById('openBottomBasketBtn');
const dockBadgeCount = document.getElementById('dockBadgeCount');
const dockDynamicSubtitle = document.getElementById('dockDynamicSubtitle');

/**
 * Update Global Counter across all views (Desktop Navbar, Drawer & Mobile Bottom Dock)
 */
export function updateGlobalCounter(triggerPulse = false) {
  const count = selectedItems.length;

  // 1. Desktop Navbar Badge
  if (navBasketBadge) {
    navBasketBadge.textContent = count;
    if (triggerPulse) {
      navBasketBadge.classList.remove('badge-pulse');
      void navBasketBadge.offsetWidth; // Trigger reflow
      navBasketBadge.classList.add('badge-pulse');
    }
  }

  // 2. Basket Drawer Header Badge
  const drawerCountBadge = document.getElementById('drawerCountBadge');
  if (drawerCountBadge) {
    drawerCountBadge.textContent = `(${count})`;
  }

  // 3. Mobile Floating Bottom Dock Badge & Dynamic Subtitle
  if (dockBadgeCount) {
    dockBadgeCount.textContent = count;
  }

  if (dockDynamicSubtitle) {
    if (count === 0) {
      dockDynamicSubtitle.textContent = 'لا توجد عناصر • اضغط + للتجميع';
    } else if (count === 1) {
      dockDynamicSubtitle.textContent = 'عنصر واحد جاهز للتحميل';
    } else if (count === 2) {
      dockDynamicSubtitle.textContent = 'عنصران جاهزان للتحميل';
    } else if (count >= 3 && count <= 10) {
      dockDynamicSubtitle.textContent = `${count} عناصر جاهزة للتحميل`;
    } else {
      dockDynamicSubtitle.textContent = `${count} عنصراً جاهزاً للتحميل`;
    }
  }

  // 4. Mobile Floating Dock State & Pulse Micro-interaction
  if (floatingBasketDock) {
    if (count > 0) {
      floatingBasketDock.classList.add('has-items');
    } else {
      floatingBasketDock.classList.remove('has-items');
    }

    if (triggerPulse) {
      floatingBasketDock.classList.remove('pulse');
      void floatingBasketDock.offsetWidth; // Trigger reflow for pulse
      floatingBasketDock.classList.add('pulse');
    }
  }
}

/**
 * Load selected items from localStorage
 */
export function loadBasketState(allItems) {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const savedIds = JSON.parse(saved);
      selectedItems = allItems.filter(item => savedIds.includes(item.id));

      // عناصر تُحمَّل عند الطلب (مثل Iconify) تُحفظ كاملة وتُستعاد من نسختها المحفوظة
      const savedDynamic = JSON.parse(localStorage.getItem(STORAGE_KEY + '-dynamic') || '[]');
      savedDynamic.forEach(d => {
        if (savedIds.includes(d.id) && !selectedItems.some(i => i.id === d.id)) {
          selectedItems.push(d);
        }
      });
      selectedItems.forEach(i => { if (i.dynamic && i.custom) registerIconifyStyle(i); });
    }
  } catch (e) {
    console.warn('Could not load basket state:', e);
  }
  updateGlobalCounter();
}

/**
 * Save selected items to localStorage
 */
function saveBasketState() {
  try {
    const ids = selectedItems.map(item => item.id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));

    const dynamicItems = selectedItems
      .filter(item => item.dynamic)
      .map(({ id, name, category, accent, html, css, svgUrl, dynamic, iconName, inline, custom, isolated }) => ({ id, name, category, accent, html, css, svgUrl, dynamic, iconName, inline, custom, isolated }));
    localStorage.setItem(STORAGE_KEY + '-dynamic', JSON.stringify(dynamicItems));
  } catch (e) {
    console.warn('Could not save basket state:', e);
  }
}

/**
 * Check if an item is in the basket
 */
export function isInBasket(itemId) {
  return selectedItems.some(item => item.id === itemId);
}

/**
 * Toggle item in the basket
 */
export function toggleBasket(item, triggerElement = null) {
  const index = selectedItems.findIndex(i => i.id === item.id);
  const isAdding = index === -1;

  if (!isAdding) {
    // Remove
    selectedItems.splice(index, 1);
    showToast(`تمت إزالة "${item.name}" من السلة`);
  } else {
    // Add
    selectedItems.push(item);
    showToast(`تمت إضافة "${item.name}" إلى السلة (+1)`);

    // Animation on trigger element if available
    if (triggerElement) {
      triggerElement.classList.remove('basket-pop');
      void triggerElement.offsetWidth;
      triggerElement.classList.add('basket-pop');
    }
  }

  saveBasketState();
  updateGlobalCounter(isAdding);
  renderDrawerList();
  updateCardStates();
}

/**
 * Remove specific item by ID
 */
export function removeFromBasket(itemId) {
  selectedItems = selectedItems.filter(item => item.id !== itemId);
  saveBasketState();
  updateGlobalCounter();
  renderDrawerList();
  updateCardStates();
}

/**
 * Clear the entire basket
 */
export function clearBasket() {
  if (selectedItems.length === 0) return;
  selectedItems = [];
  saveBasketState();
  updateGlobalCounter();
  renderDrawerList();
  updateCardStates();
  showToast('تم تفريغ السلة بالكامل');
}

/**
 * Update card action buttons active state in the DOM
 */
export function updateCardStates() {
  document.querySelectorAll('.btn-add-basket').forEach(btn => {
    const btnId = btn.dataset.id;
    if (isInBasket(btnId)) {
      btn.classList.add('in-basket');
      btn.title = 'إزالة من السلة';
      btn.innerHTML = '<i class="fas fa-check"></i>';
    } else {
      btn.classList.remove('in-basket');
      btn.title = 'إضافة إلى السلة';
      btn.innerHTML = '<i class="fas fa-bookmark"></i>';
    }
  });
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

/**
 * تنظيف HTML المستورد: يزيل السكربتات والعناصر الخطرة ومعالجات الأحداث وروابط javascript:
 */
export function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  doc.querySelectorAll('script, iframe, object, embed, link, meta, base, style, form').forEach(n => n.remove());
  doc.body.querySelectorAll('*').forEach(el => {
    [...el.attributes].forEach(attr => {
      const name = attr.name.toLowerCase();
      const val = attr.value.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
      const isUrlAttr = ['href', 'src', 'xlink:href', 'formaction', 'action'].includes(name);
      const unsafeUrl = isUrlAttr && (val.startsWith('javascript:') || val.startsWith('vbscript:') || val.startsWith('data:text/html') || val.startsWith('data:application/xhtml'));
      if (name.startsWith('on') || unsafeUrl || name === 'srcdoc') el.removeAttribute(attr.name);
    });
  });
  return doc.body.innerHTML;
}

function sanitizeCss(css) {
  return String(css || '')
    .replace(/@import\s+[^;]+;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/behavior\s*:\s*[^;]+;?/gi, '')
    .replace(/-moz-binding\s*:\s*[^;]+;?/gi, '')
    .replace(/url\(\s*(['"]?)\s*(?:javascript|vbscript):[^)]*\)/gi, 'none')
    .replace(/url\(\s*(['"]?)\s*data:text\/html[^)]*\)/gi, 'none');
}

function previewMarkup(item) {
  if (item.isolated) {
    const doc = generateSingleItemHTML(item);
    return `<div class="mini-live-stage mini-live-stage--frame"><iframe class="mini-frame" sandbox="allow-scripts" tabindex="-1" title="معاينة ${esc(item.name)}" srcdoc="${esc(doc)}"></iframe></div>`;
  }
  return `<div class="mini-live-stage">${item.html}</div>`;
}

function moveItem(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= selectedItems.length) return;
  [selectedItems[index], selectedItems[target]] = [selectedItems[target], selectedItems[index]];
  saveBasketState();
  renderDrawerList();
}

/**
 * Render items in the Basket Drawer with Visual Mini-Preview
 */
function renderDrawerList() {
  if (!basketList) return;

  if (selectedItems.length === 0) {
    basketList.innerHTML = `
      <div class="empty-state" style="padding: 50px 10px;">
        <i class="fas fa-shopping-bag" style="font-size: 38px; margin-bottom: 12px; color: var(--text-dim);"></i>
        <h4 style="font-size: 15px; color: var(--text-secondary); margin-bottom: 6px;">السلة فارغة</h4>
        <p style="font-size: 12.5px; color: var(--text-muted);">انقر على أيقونة الإضافة في أي عنصر لتجميعه هنا ومعاينته حياً وتصدير حزمة مخصصة.</p>
      </div>`;
    return;
  }

  basketList.innerHTML = '';
  const fragment = document.createDocumentFragment();

  selectedItems.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'basket-item';

    card.innerHTML = `
      <div class="basket-item-preview" style="--accent: ${esc(item.accent || '#48dbfb')};">
        ${previewMarkup(item)}
      </div>
      <div class="basket-item-content">
        <div class="basket-item-title">${esc(item.name)}</div>
        <div class="basket-item-cat">${esc(String(item.category).toUpperCase())}</div>
      </div>
      <div class="basket-item-tools">
        <button class="basket-tool" data-act="up" title="تحريك للأعلى" ${index === 0 ? 'disabled' : ''}><i class="fas fa-chevron-up"></i></button>
        <button class="basket-tool" data-act="down" title="تحريك للأسفل" ${index === selectedItems.length - 1 ? 'disabled' : ''}><i class="fas fa-chevron-down"></i></button>
        <button class="basket-tool" data-act="edit" title="فتح في المحرر المباشر"><i class="fas fa-pen-ruler"></i></button>
        <button class="basket-tool" data-act="copy" title="نسخ HTML + CSS"><i class="fas fa-copy"></i></button>
      </div>
      <button class="basket-item-remove" title="حذف من السلة" data-id="${esc(item.id)}">
        <i class="fas fa-trash-alt"></i>
      </button>
    `;

    card.querySelector('.basket-item-remove').addEventListener('click', () => removeFromBasket(item.id));
    card.querySelector('[data-act="up"]').addEventListener('click', () => moveItem(index, -1));
    card.querySelector('[data-act="down"]').addEventListener('click', () => moveItem(index, 1));
    card.querySelector('[data-act="edit"]').addEventListener('click', () => {
      closeDrawer();
      openModal(item, 'editor');
    });
    card.querySelector('[data-act="copy"]').addEventListener('click', () => {
      copyText(`<!-- HTML -->\n${item.html}\n\n/* CSS */\n${item.css}`, 'تم نسخ HTML + CSS للعنصر');
    });

    fragment.appendChild(card);
  });

  basketList.appendChild(fragment);
}

async function copyText(text, okMessage) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;top:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (!ok) { showToast('تعذر النسخ التلقائي!'); return; }
  }
  showToast(okMessage);
}

function bundleCss() {
  return selectedItems.map(item => `/* ==========================================\n   ${item.name} (${item.id})\n   ========================================== */\n${item.css}`).join('\n\n');
}

function copyCombinedHTML() {
  if (!selectedItems.length) { showToast('السلة فارغة!'); return; }
  const html = selectedItems.map(i => `<!-- ${i.name} -->\n${i.html}`).join('\n\n');
  copyText(html, `✓ تم نسخ الـ HTML المجمع (${selectedItems.length} عنصر)!`);
}

function downloadCssFile() {
  if (!selectedItems.length) { showToast('السلة فارغة!'); return; }
  downloadTextFile(`nexusui-bundle-${selectedItems.length}.css`, bundleCss(), 'text/css');
  showToast('جاري تحميل ملف CSS...');
}

function exportJson() {
  if (!selectedItems.length) { showToast('السلة فارغة!'); return; }
  const payload = {
    app: 'NexusUI',
    version: 1,
    exportedAt: new Date().toISOString(),
    items: selectedItems.map(({ id, name, category, accent, html, css, svgUrl, dynamic, iconName, inline, custom, isolated }) => ({ id, name, category, accent, html, css, svgUrl, dynamic, iconName, inline, custom, isolated }))
  };
  downloadTextFile(`nexusui-basket-${selectedItems.length}.json`, JSON.stringify(payload, null, 2), 'application/json');
  showToast('جاري تصدير السلة كملف JSON...');
}

async function importJson(file) {
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES) { showToast('الملف كبير جداً (الحد 3MB)'); return; }
  try {
    const data = JSON.parse(await file.text());
    const list = Array.isArray(data) ? data : data && Array.isArray(data.items) ? data.items : null;
    if (!list) throw new Error('bad-shape');

    let added = 0, skipped = 0;
    for (const raw of list.slice(0, MAX_IMPORT_ITEMS)) {
      if (!raw || typeof raw.id !== 'string' || typeof raw.html !== 'string' || typeof raw.css !== 'string') { skipped++; continue; }
      if (selectedItems.some(i => i.id === raw.id)) { skipped++; continue; }

      // عنصر معروف في المنصة؟ استخدم نسختنا الموثوقة بدل المستورد
      const known = allItemsRef.find(i => i.id === raw.id);
      if (known) { selectedItems.push(known); added++; continue; }

      selectedItems.push({
        id: String(raw.id).slice(0, 120),
        name: String(raw.name || raw.id).slice(0, 120),
        category: String(raw.category || 'imported').slice(0, 40),
        accent: /^#[0-9a-f]{3,8}$/i.test(raw.accent || '') ? raw.accent : '#48dbfb',
        html: sanitizeHtml(raw.html),
        css: sanitizeCss(raw.css),
        dynamic: true,
        isolated: true
      });
      added++;
    }

    saveBasketState();
    updateGlobalCounter(added > 0);
    renderDrawerList();
    updateCardStates();
    showToast(`تم استيراد ${added} عنصر${skipped ? ` (تخطي ${skipped})` : ''}`);
  } catch (err) {
    console.warn('[NexusUI] Import failed:', err);
    showToast('ملف غير صالح: تأكد أنه JSON مُصدَّر من NexusUI');
  }
}

/**
 * Open Drawer
 */
export function openDrawer() {
  renderDrawerList();
  drawerOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

/**
 * Close Drawer
 */
export function closeDrawer() {
  drawerOverlay.classList.remove('open');
  document.body.style.overflow = '';
}

/**
 * Copy Combined CSS for all selected items
 */
async function copyCombinedCSS() {
  if (selectedItems.length === 0) {
    showToast('السلة فارغة!');
    return;
  }

  const combined = selectedItems.map(item => `/* ==========================================\n   ${item.name} (${item.id})\n   ========================================== */\n${item.css}`).join('\n\n');

  try {
    await navigator.clipboard.writeText(combined);
    showToast(`✓ تم نسخ الـ CSS المجمع (${selectedItems.length} عنصر)!`);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = combined;
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(`✓ تم نسخ الـ CSS المجمع (${selectedItems.length} عنصر)!`);
  }
}

/**
 * Download Standalone Bundle HTML File
 */
function downloadBundleFile() {
  if (selectedItems.length === 0) {
    showToast('السلة فارغة!');
    return;
  }

  const bundleHtml = generateBundleHTML(selectedItems);
  downloadHTMLFile(`nexusui-bundle-${selectedItems.length}.html`, bundleHtml);
  showToast(`جاري تحميل حزمة العناصر (${selectedItems.length} عنصر)...`);
}

/**
 * Initialize Basket Drawer Event Listeners
 */
export function initBasket(allItems) {
  allItemsRef = allItems;
  loadBasketState(allItems);

  // حفظ تعديلات المحرر: تحديث العنصر الموجود في السلة، أو إضافة نسخة معدّلة إن لم يكن موجوداً.
  window.addEventListener('nexus:save-edited-item', (e) => {
    const { originalId, editedItem, customItem } = e.detail || {};
    if (!editedItem || !customItem) return;

    const existingIndex = selectedItems.findIndex(item => item.id === originalId);
    if (existingIndex !== -1) {
      // استبدال بيانات العنصر بالكامل مع الحفاظ على موضعه في السلة.
      selectedItems[existingIndex] = {
        ...selectedItems[existingIndex],
        ...editedItem,
        id: originalId,
        dynamic: true,
        isolated: true
      };
      showToast(`تم تحديث "${selectedItems[existingIndex].name}" داخل السلة`);
    } else {
      // إذا فُتح المحرر من المعرض ولم يكن العنصر في السلة، نضيف نسخة مخصصة.
      if (!selectedItems.some(item => item.id === customItem.id)) {
        selectedItems.push(customItem);
      }
      showToast(`تمت إضافة النسخة المعدّلة "${customItem.name}" إلى السلة`);
    }

    saveBasketState();
    updateGlobalCounter(true);
    renderDrawerList();
    updateCardStates();
  });

  // نسخة معدّلة قادمة من المحرر المباشر (توافق مع الإصدارات السابقة)
  window.addEventListener('nexus:add-custom-item', (e) => {
    const item = e.detail && e.detail.item;
    if (!item) return;
    selectedItems.push(item);
    saveBasketState();
    updateGlobalCounter(true);
    renderDrawerList();
    showToast(`تمت إضافة "${item.name}" إلى السلة`);
  });

  document.getElementById('bundleCopyHtmlBtn')?.addEventListener('click', copyCombinedHTML);
  document.getElementById('bundleDownloadCssBtn')?.addEventListener('click', downloadCssFile);
  document.getElementById('bundleExportJsonBtn')?.addEventListener('click', exportJson);
  const importInput = document.getElementById('importJsonInput');
  document.getElementById('bundleImportJsonBtn')?.addEventListener('click', () => importInput && importInput.click());
  importInput?.addEventListener('change', async () => {
    await importJson(importInput.files[0]);
    importInput.value = '';
  });

  // تحديث عنصر في السلة عند تخصيصه (مثل أيقونات Iconify)
  window.addEventListener('nexus:item-updated', (e) => {
    const updated = e.detail && e.detail.item;
    if (!updated) return;
    const inBasket = selectedItems.find(i => i.id === updated.id);
    if (!inBasket) return;
    if (inBasket !== updated) {
      Object.assign(inBasket, {
        html: updated.html,
        css: updated.css,
        inline: updated.inline,
        custom: updated.custom
      });
    }
    saveBasketState();
    renderDrawerList();
  });

  // Desktop Navbar Basket Button
  if (navBasketBtn) {
    navBasketBtn.addEventListener('click', openDrawer);
  }

  // Mobile Bottom Floating Basket Dock
  if (openBottomBasketBtn) {
    openBottomBasketBtn.addEventListener('click', openDrawer);
  }
  if (floatingBasketDock) {
    floatingBasketDock.addEventListener('click', (e) => {
      openDrawer();
    });
  }

  if (drawerClose) {
    drawerClose.addEventListener('click', closeDrawer);
  }

  if (drawerOverlay) {
    drawerOverlay.addEventListener('click', e => {
      if (e.target === drawerOverlay) closeDrawer();
    });
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drawerOverlay && drawerOverlay.classList.contains('open')) {
      closeDrawer();
    }
  });

  if (bundleCopyCssBtn) {
    bundleCopyCssBtn.addEventListener('click', copyCombinedCSS);
  }

  if (bundleDownloadBtn) {
    bundleDownloadBtn.addEventListener('click', downloadBundleFile);
  }

  if (clearBasketBtn) {
    clearBasketBtn.addEventListener('click', async () => {
      if (selectedItems.length === 0) {
        showToast('السلة فارغة بالفعل!');
        return;
      }

      const confirmed = await showConfirmModal({
        title: "تفريغ السلة",
        message: "هل أنت متأكد من رغبتك في تفريغ كافة العناصر من السلة؟ لا يمكن التراجع عن هذا الإجراء.",
        confirmText: "نعم، تفريغ السلة",
        cancelText: "تراجع",
        danger: true
      });

      if (confirmed) {
        clearBasket();
      }
    });
  }
}
