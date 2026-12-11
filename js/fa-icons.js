/**
 * fa-icons.js - تحميل مكتبة أيقونات Font Awesome + الأيقونات الحصرية
 * وتحويلها إلى عناصر بنفس بنية بقية المنصة (id, name, category, accent, html, css)
 *
 * مصادر البيانات:
 *   ./data/iconsfontawesome.json  (أيقونات Font Awesome)
 *   ./data/custom-icons.json      (الأيقونات الحصرية)
 */

const SUPPORTED_STYLES = ['solid', 'regular', 'brands'];

const FA_CSS_NOTE = '/* هذه الأيقونة تعتمد على مكتبة Font Awesome 6 — أضف رابط المكتبة داخل <head> */';
const CUSTOM_CSS_NOTE = '/* أيقونة SVG مستقلة — لا تحتاج إلى CSS إضافي، وتأخذ لون النص الحالي (currentColor) */';

async function fetchJSON(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.warn(`[NexusUI] تعذر تحميل ${url}`, e);
    return null;
  }
}

export async function loadFaIcons() {
  const items = [];

  const [faData, customData] = await Promise.all([
    fetchJSON('./data/iconsfontawesome.json'),
    fetchJSON('./data/custom-icons.json')
  ]);

  // أ) أيقونات Font Awesome
  if (faData) {
    Object.entries(faData).forEach(([name, icon]) => {
      const classic = icon.svgs && icon.svgs.classic;
      if (!classic) return;

      Object.keys(classic).forEach(style => {
        if (!SUPPORTED_STYLES.includes(style)) return;

        let svg = classic[style].raw || '';
        if (svg && !svg.includes('width=')) {
          svg = svg.replace('<svg', '<svg width="100%" height="100%" fill="currentColor"');
        }

        items.push({
          id: `fa-${style}-${name}`,
          name,
          category: style,
          accent: '#48dbfb',
          html: `<i class="fa-${style} fa-${name}"></i>`,
          css: FA_CSS_NOTE,
          svg, // للمعاينة فقط داخل البطاقة
          terms: (icon.search && icon.search.terms) || []
        });
      });
    });
  }

  // ب) الأيقونات الحصرية
  if (customData) {
    Object.entries(customData).forEach(([key, icon]) => {
      items.push({
        id: `fa-custom-${key}`,
        name: icon.name || key,
        category: 'custom',
        accent: '#feca57',
        html: icon.svg,
        css: CUSTOM_CSS_NOTE,
        terms: [key, icon.name || '', 'custom', 'exclusive', 'حصرية']
      });
    });
  }

  return items;
}
