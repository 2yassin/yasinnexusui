/**
 * iconify-editor.js - نافذة تخصيص أيقونات Iconify
 * الحجم، لون الأيقونة، سماكة الخط، وزن الخط، لون وشكل الخلفية، الاستدارة، الظل
 */

import { showToast } from './modal.js';
import {
  DEFAULT_ICON_STATE,
  buildIconifyMarkup,
  buildCustomSvg
} from './iconify-lib.js';

const STROKE_OPTIONS = [
  { label: 'رفيع', value: '1' },
  { label: 'عادي', value: '1.5' },
  { label: 'متوسط', value: '2' },
  { label: 'سميك', value: '2.5' },
  { label: 'أسمك', value: '3' }
];

const SHADOW_OPTIONS = [
  { label: 'بدون', value: 'none' },
  { label: 'خفيف', value: '0 2px 6px rgba(0,0,0,.3)' },
  { label: 'متوسط', value: '0 4px 14px rgba(72,219,251,.25)' },
  { label: 'قوي', value: '0 8px 24px rgba(72,219,251,.4)' }
];

const SHAPE_OPTIONS = [
  { label: 'مربع', value: 'square' },
  { label: 'حواف', value: 'rounded' },
  { label: 'دائرة', value: 'circle' },
  { label: 'بدون', value: 'none' }
];

const WEIGHT_OPTIONS = [
  { label: 'عادي', value: 'normal' },
  { label: 'عريض', value: 'bold' }
];

async function copyText(text, okMessage) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMessage);
  } catch (e) {
    showToast('تعذر النسخ، تأكد من فتح الصفحة عبر http/https');
  }
}

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function segmented(options, activeValue, onChange, extra = '') {
  const wrap = el('div', 'ify-ed-seg ' + extra);
  options.forEach(opt => {
    const b = el('button', opt.value === String(activeValue) ? 'active' : '');
    b.type = 'button';
    b.textContent = opt.label;
    b.addEventListener('click', () => {
      wrap.querySelectorAll('button').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      onChange(opt.value);
    });
    wrap.appendChild(b);
  });
  return wrap;
}

function group(labelText, valueText) {
  const g = el('div', 'ify-ed-group');
  const label = el('label', '', `<span>${labelText}</span>${valueText !== undefined ? `<span class="val">${valueText}</span>` : ''}`);
  g.appendChild(label);
  return { g, label };
}

/**
 * يفتح نافذة التخصيص
 * @param {object} item     عنصر Iconify
 * @param {function} onApply (state | null) => void   null = إعادة ضبط
 */
export function openIconifyEditor(item, onApply) {
  const state = { ...DEFAULT_ICON_STATE, ...(item.custom || {}) };

  const overlay = el('div', 'ify-ed-overlay');
  const sheet = el('div', 'ify-ed-sheet');

  // رأس النافذة
  const head = el('div', 'ify-ed-head');
  head.appendChild(el('span', 'ify-ed-title', `تخصيص: <b>${item.name}</b>`));
  const closeBtn = el('button', 'ify-ed-close', '<i class="fas fa-times"></i>');
  closeBtn.type = 'button';
  head.appendChild(closeBtn);

  // المعاينة
  const preview = el('div', 'ify-ed-preview');
  function refresh() {
    preview.innerHTML = buildIconifyMarkup(item, state).inline;
  }

  const body = el('div', 'ify-ed-body');

  // الحجم
  const size = group('الحجم', state.size + 'px');
  const sizeInput = el('input');
  sizeInput.type = 'range'; sizeInput.min = '16'; sizeInput.max = '120'; sizeInput.value = state.size;
  sizeInput.addEventListener('input', () => {
    state.size = +sizeInput.value;
    size.label.querySelector('.val').textContent = state.size + 'px';
    refresh();
  });
  size.g.appendChild(sizeInput);

  // لون الأيقونة
  const color = group('لون الأيقونة', state.color);
  const colorInput = el('input');
  colorInput.type = 'color'; colorInput.value = state.color;
  colorInput.addEventListener('input', () => {
    state.color = colorInput.value;
    color.label.querySelector('.val').textContent = state.color;
    refresh();
  });
  color.g.appendChild(colorInput);

  // سماكة الخط
  const stroke = group('سماكة الخط', state.stroke);
  stroke.g.appendChild(segmented(STROKE_OPTIONS, state.stroke, v => {
    state.stroke = +v;
    stroke.label.querySelector('.val').textContent = state.stroke;
    refresh();
  }, 'five'));

  // وزن الخط
  const weight = group('وزن الخط');
  weight.g.appendChild(segmented(WEIGHT_OPTIONS, state.fontWeight, v => {
    state.fontWeight = v;
    refresh();
  }, 'two'));

  // لون الخلفية + شفاف
  const bg = group('لون الخلفية', state.bgColor);
  const bgRow = el('div', 'ify-ed-row');
  const bgInput = el('input');
  bgInput.type = 'color'; bgInput.value = state.bgColor;
  bgInput.addEventListener('input', () => {
    state.bgColor = bgInput.value;
    state.bgTransparent = false;
    transparentCheck.checked = false;
    bg.label.querySelector('.val').textContent = state.bgColor;
    refresh();
  });
  const transparentLabel = el('label', 'ify-ed-check');
  const transparentCheck = el('input');
  transparentCheck.type = 'checkbox';
  transparentCheck.checked = state.bgTransparent;
  transparentCheck.addEventListener('change', () => {
    state.bgTransparent = transparentCheck.checked;
    refresh();
  });
  transparentLabel.append(transparentCheck, document.createTextNode(' شفاف'));
  bgRow.append(bgInput, transparentLabel);
  bg.g.appendChild(bgRow);

  // شكل الخلفية
  const shape = group('شكل الخلفية');
  const radius = group('استدارة الحواف', state.radius + 'px');
  radius.g.style.display = state.shape === 'rounded' ? '' : 'none';
  shape.g.appendChild(segmented(SHAPE_OPTIONS, state.shape, v => {
    state.shape = v;
    radius.g.style.display = v === 'rounded' ? '' : 'none';
    refresh();
  }));

  // الاستدارة
  const radiusInput = el('input');
  radiusInput.type = 'range'; radiusInput.min = '0'; radiusInput.max = '30'; radiusInput.value = state.radius;
  radiusInput.addEventListener('input', () => {
    state.radius = +radiusInput.value;
    radius.label.querySelector('.val').textContent = state.radius + 'px';
    refresh();
  });
  radius.g.appendChild(radiusInput);

  // الظل
  const shadow = group('الظل');
  shadow.g.appendChild(segmented(SHADOW_OPTIONS, state.shadow, v => {
    state.shadow = v;
    refresh();
  }));

  body.append(size.g, color.g, stroke.g, weight.g, bg.g, shape.g, radius.g, shadow.g);

  // الأزرار
  const actions = el('div', 'ify-ed-actions');

  const applyBtn = el('button', 'ify-ed-btn primary', '<i class="fas fa-check"></i> تطبيق على البطاقة');
  applyBtn.type = 'button';
  applyBtn.addEventListener('click', () => {
    onApply({ ...state });
    close();
    showToast('✓ تم تطبيق التخصيص');
  });

  const htmlBtn = el('button', 'ify-ed-btn', '<i class="fas fa-code"></i> نسخ HTML');
  htmlBtn.type = 'button';
  htmlBtn.addEventListener('click', () =>
    copyText(buildIconifyMarkup(item, state).inline, '✓ تم نسخ كود HTML!'));

  const svgBtn = el('button', 'ify-ed-btn', '<i class="fas fa-vector-square"></i> نسخ SVG');
  svgBtn.type = 'button';
  svgBtn.addEventListener('click', async () => {
    try {
      const res = await fetch(item.svgUrl);
      if (!res.ok) throw new Error('SVG');
      const raw = await res.text();
      if (!raw.trim().startsWith('<svg')) throw new Error('Invalid');
      await copyText(buildCustomSvg(raw, state), '✓ تم نسخ كود SVG!');
    } catch (e) {
      showToast('تعذر جلب SVG');
    }
  });

  const resetBtn = el('button', 'ify-ed-btn ghost', '<i class="fas fa-undo"></i> إعادة ضبط');
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', () => {
    onApply(null);
    close();
    showToast('تمت إعادة الضبط');
  });

  actions.append(applyBtn, htmlBtn, svgBtn, resetBtn);

  sheet.append(head, preview, body, actions);
  overlay.appendChild(sheet);
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  refresh();

  function close() {
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = '';
    overlay.remove();
  }
  function onKey(e) {
    if (e.key === 'Escape') close();
  }

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', e => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', onKey);
}
