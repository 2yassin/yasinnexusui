/**
 * editor.js - Live Editor (Phase 3)
 * محرر HTML/CSS مباشر داخل نافذة التفاصيل مع معاينة معزولة (iframe sandbox).
 * التعديلات لا تمس العنصر الأصلي؛ يمكن حفظها كنسخة جديدة في السلة.
 */

import { generateSingleItemHTML } from './generator.js';

let baseItem = null;
let bgLight = false;
let debounceTimer = null;
let showToastFn = () => {};

const $ = (id) => document.getElementById(id);

function updatePreview() {
  const frame = $('editorPreview');
  if (!frame) return;

  const item = getEditedItem();
  if (!item) return;

  let doc = generateSingleItemHTML(item);
  if (typeof doc !== 'string') return;

  if (bgLight) {
    doc = doc.replace(
      '</head>',
      '<style>body{background:#f1f5f9 !important;background-image:none !important;color:#0f172a}</style></head>'
    );
  }
  frame.srcdoc = doc;
}

function schedulePreview() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(updatePreview, 250);
}

function setSubtab(name) {
  document.querySelectorAll('.editor-subtab').forEach(b =>
    b.classList.toggle('active', b.dataset.editorTab === name));
  const htmlEl = $('editorHtml');
  const cssEl = $('editorCss');
  if (htmlEl) htmlEl.hidden = name !== 'html';
  if (cssEl) cssEl.hidden = name !== 'css';
}

function getActiveTab() {
  const active = document.querySelector('.editor-subtab.active');
  return active?.dataset.editorTab === 'css' ? 'css' : 'html';
}

/** يحمّل عنصراً في المحرر */
export function loadEditor(item) {
  if (!item || typeof item !== 'object' || !$('editorHtml') || !$('editorCss')) return;

  // تصفير الحالة السابقة لمنع التسريب بين العناصر
  clearTimeout(debounceTimer);
  debounceTimer = null;
  bgLight = false;

  baseItem = item;
  $('editorHtml').value = item.html || '';
  $('editorCss').value = item.css || '';
  setSubtab('html');
  updatePreview();
}

/** العنصر بعد التعديل (نسخة، لا يغيّر الأصل) */
export function getEditedItem() {
  if (!baseItem || !$('editorHtml') || !$('editorCss')) return null;
  return { ...baseItem, html: $('editorHtml').value, css: $('editorCss').value };
}

export function initEditor({ showToast } = {}) {
  if (typeof showToast === 'function') showToastFn = showToast;
  if (!$('editorPane') || !$('editorHtml') || !$('editorCss')) return;

  document.querySelectorAll('.editor-subtab').forEach(btn =>
    btn.addEventListener('click', () => setSubtab(btn.dataset.editorTab)));

  ['editorHtml', 'editorCss'].forEach(id => {
    const area = $(id);
    if (!area) return;
    area.addEventListener('input', schedulePreview);
    // Tab يدرج مسافتين بدل نقل التركيز (يدعم Shift+Tab لإزالة مسافتين)
    area.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      e.preventDefault();

      const { selectionStart: s, selectionEnd: en } = area;
      if (!e.shiftKey) {
        area.value = area.value.slice(0, s) + '  ' + area.value.slice(en);
        area.selectionStart = area.selectionEnd = s + 2;
      } else {
        // إزالة حتى مسافتين قبل المؤشر إن وُجدتا
        const before = area.value.slice(0, s);
        const removeCount = before.endsWith('  ') ? 2 : before.endsWith(' ') ? 1 : 0;
        if (removeCount) {
          area.value = before.slice(0, -removeCount) + area.value.slice(en);
          area.selectionStart = area.selectionEnd = s - removeCount;
        } else {
          area.selectionStart = area.selectionEnd = s;
        }
      }
      schedulePreview();
    });
  });

  $('editorCopyBtn')?.addEventListener('click', async () => {
    const tab = getActiveTab();
    const activeArea = tab === 'css' ? $('editorCss') : $('editorHtml');
    if (!activeArea) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(activeArea.value);
      } else {
        activeArea.focus();
        activeArea.select();
        if (!document.execCommand('copy')) throw new Error('copy-failed');
      }
      showToastFn(`تم نسخ كود ${tab === 'css' ? 'CSS' : 'HTML'}`);
    } catch {
      showToastFn('تعذر النسخ؛ حدد الكود وانسخه يدوياً');
    }
  });

  $('editorBgBtn')?.addEventListener('click', () => {
    bgLight = !bgLight;
    updatePreview();
  });

  $('editorResetBtn')?.addEventListener('click', () => {
    if (!baseItem) return;
    $('editorHtml').value = baseItem.html || '';
    $('editorCss').value = baseItem.css || '';
    updatePreview();
    showToastFn('تمت استعادة الكود الأصلي');
  });

  $('editorSaveBtn')?.addEventListener('click', () => {
    if (!baseItem) return;
    const edited = getEditedItem();
    if (!edited) return;

    // نسخة جديدة معرّفها مستقل — تُضاف للسلة كعنصر إضافي
    const customItem = {
      ...edited,
      id: `${baseItem.id}-custom-${Date.now().toString(36)}`,
      name: `${baseItem.name} (معدّل)`,
      dynamic: true,
      isolated: true
    };

    window.dispatchEvent(new CustomEvent('nexus:save-edited-item', {
      detail: {
        originalId: baseItem.id,
        editedItem: {
          ...edited,
          id: baseItem.id,
          dynamic: true,
          isolated: true
        },
        customItem
      }
    }));
    showToastFn('تم حفظ التعديلات وتحديث العنصر في السلة');
  });
}