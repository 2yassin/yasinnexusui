/**
 * iconify-lib.js - تحميل مكتبات Iconify عند الطلب وتحويلها إلى عناصر المنصة
 * (id, name, category, accent, html, css) بنفس بنية بقية الأقسام.
 *
 * المصدر: https://api.iconify.design  (يحتاج اتصال إنترنت)
 * العرض:  مكوّن <iconify-icon> المحمّل في index.html
 */

export const ICONIFY_LIBRARIES = [
  { name: 'Lucide', prefix: 'lucide' },
  { name: 'Font Awesome Solid', prefix: 'fa6-solid' },
  { name: 'Font Awesome Regular', prefix: 'fa6-regular' },
  { name: 'Font Awesome Brands', prefix: 'fa6-brands' },
  { name: 'Bootstrap Icons', prefix: 'bi' },
  { name: 'Material Design', prefix: 'mdi' },
  { name: 'Tabler Icons', prefix: 'tabler' },
  { name: 'Phosphor', prefix: 'ph' },
  { name: 'Heroicons', prefix: 'heroicons' },
  { name: 'Remix Icon', prefix: 'ri' },
  { name: 'Carbon', prefix: 'carbon' },
  { name: 'Iconoir', prefix: 'iconoir' }
];

const ICONIFY_CSS_NOTE =
  '/* تعتمد هذه الأيقونة على مكوّن Iconify — أضف سكربت iconify-icon داخل <head> */\n' +
  'iconify-icon {\n  font-size: 36px;\n  color: currentColor;\n}';

const cache = {};

/**
 * يجلب مكتبة واحدة (مرة واحدة فقط ثم من الكاش) ويعيد مصفوفة عناصر جاهزة
 */
export async function ensureIconifyLibrary(prefix) {
  if (cache[prefix]) return cache[prefix];

  const response = await fetch(
    `https://api.iconify.design/collection?prefix=${encodeURIComponent(prefix)}`
  );
  if (!response.ok) throw new Error(`Iconify: failed to load ${prefix}`);
  const data = await response.json();

  let names = data.uncategorized ? [...data.uncategorized] : [];
  if (data.categories) {
    Object.values(data.categories).forEach(list => names.push(...list));
  }
  names = [...new Set(names)].sort((a, b) => a.localeCompare(b));

  const items = names.map(name => ({
    id: `ify-${prefix}-${name}`,
    name,
    category: prefix,
    accent: '#a29bfe',
    iconName: `${prefix}:${name}`,
    html: `<iconify-icon icon="${prefix}:${name}"></iconify-icon>`,
    css: ICONIFY_CSS_NOTE,
    svgUrl: `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg`,
    dynamic: true // عناصر تُحمَّل عند الطلب (تُحفظ كاملة في السلة)
  }));

  cache[prefix] = items;
  return items;
}

// ==========================================================
// تخصيص الأيقونة (الحجم، اللون، السماكة، الخلفية، الشكل، الظل)
// ==========================================================

export const DEFAULT_ICON_STATE = {
  size: 36,
  color: '#48dbfb',
  stroke: 2,
  fontWeight: 'normal',
  bgColor: '#1b1a3a',
  bgTransparent: false,
  shape: 'rounded',
  radius: 14,
  shadow: 'none'
};

export function iconNameOf(item) {
  if (item.iconName) return item.iconName;
  const m = item.html && item.html.match(/icon="([^"]+)"/);
  return m ? m[1] : '';
}

function safeClass(id) {
  return 'ify-' + String(id).replace(/^ify-/, '').replace(/[^a-zA-Z0-9_-]/g, '-');
}

/**
 * يبني كود الأيقونة المخصصة: html + css (للمنصة والسلة) و inline (نسخة بأنماط مضمّنة)
 */
export function buildIconifyMarkup(item, state) {
  const cls = safeClass(item.id);
  const icon = iconNameOf(item);
  const box = Math.max(state.size + 30, 60);
  const radius =
    state.shape === 'circle' ? '50%'
      : (state.shape === 'square' || state.shape === 'none') ? '0'
        : state.radius + 'px';
  const bg = (state.bgTransparent || state.shape === 'none') ? 'transparent' : state.bgColor;

  const css =
`.${cls} {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${box}px;
  height: ${box}px;
  background: ${bg};
  border-radius: ${radius};
  box-shadow: ${state.shadow};
}

.${cls} iconify-icon {
  font-size: ${state.size}px;
  color: ${state.color};
  font-weight: ${state.fontWeight};
  --iconify-icon-stroke-width: ${state.stroke};
}`;

  const html =
`<div class="${cls}">
  <iconify-icon icon="${icon}"></iconify-icon>
</div>`;

  const inline =
`<div style="display:inline-flex;align-items:center;justify-content:center;width:${box}px;height:${box}px;background:${bg};border-radius:${radius};box-shadow:${state.shadow};"><iconify-icon icon="${icon}" style="font-size:${state.size}px;color:${state.color};font-weight:${state.fontWeight};"></iconify-icon></div>`;

  return { html, css, inline };
}

// ---- أنماط الأيقونات المخصصة (عنصر <style> عام لمعاينة البطاقات والسلة) ----
const styleMap = new Map();
let styleEl = null;

export function registerIconifyStyle(item) {
  if (item.custom && item.css) {
    styleMap.set(item.id, item.css);
  } else {
    styleMap.delete(item.id);
  }
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'ify-custom-styles';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = [...styleMap.values()].join('\n\n');
}

/**
 * يطبّق التخصيص على العنصر (state = null لإعادة الضبط)
 */
export function applyIconifyState(item, state) {
  if (!state) {
    item.custom = null;
    item.inline = null;
    item.html = `<iconify-icon icon="${iconNameOf(item)}"></iconify-icon>`;
    item.css = ICONIFY_CSS_NOTE;
  } else {
    const m = buildIconifyMarkup(item, state);
    item.custom = { ...state };
    item.html = m.html;
    item.css = m.css;
    item.inline = m.inline;
  }
  registerIconifyStyle(item);
}

/**
 * يعدّل كود SVG المجلوب حسب التخصيص (اللون، الحجم، السماكة)
 */
export function buildCustomSvg(svg, state) {
  svg = svg
    .replace(/currentColor/g, state.color)
    .replace(/(<svg\b[^>]*?)\bwidth="[^"]*"/, `$1width="${state.size}"`)
    .replace(/(<svg\b[^>]*?)\bheight="[^"]*"/, `$1height="${state.size}"`);

  if (!/width=/.test(svg)) svg = svg.replace(/<svg\b/, `<svg width="${state.size}"`);
  if (!/height=/.test(svg)) svg = svg.replace(/<svg\b/, `<svg height="${state.size}"`);

  svg = svg.replace(/stroke-width="[^"]*"/g, `stroke-width="${state.stroke}"`);
  if (!/stroke-width=/.test(svg) && /stroke=/.test(svg)) {
    svg = svg.replace(/<svg\b/, `<svg stroke-width="${state.stroke}"`);
  }
  return svg;
}
