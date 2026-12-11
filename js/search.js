/**
 * search.js - Advanced Search Engine (Phase 5)
 * - تطبيع عربي (تشكيل، همزات، ة/ه، ى/ي) للبحث المتسامح
 * - AND بين الكلمات، -كلمة للاستبعاد، "عبارة كاملة"
 * - مرشحات: cat:التصنيف  |  code:نص داخل HTML/CSS
 */

const DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;

export function normalize(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
}

const FILTER_KEYS = {
  cat: 'cat', category: 'cat', 'تصنيف': 'cat',
  code: 'code', 'كود': 'code'
};

/**
 * يحلل نص البحث إلى شروط منظمة
 */
export function parseQuery(raw) {
  const parsed = { include: [], exclude: [], cat: [], code: [], empty: true };
  const re = /(-?)(?:"([^"]+)"|(\S+))/g;
  let m;
  while ((m = re.exec(String(raw || ''))) !== null) {
    const negative = m[1] === '-';
    let token = m[2] ?? m[3];
    if (!token) continue;

    const colon = token.indexOf(':');
    if (!negative && colon > 0) {
      const key = FILTER_KEYS[token.slice(0, colon).toLowerCase()];
      const val = normalize(token.slice(colon + 1));
      if (key && val) {
        parsed[key].push(val);
        parsed.empty = false;
        continue;
      }
    }

    token = normalize(token);
    if (!token) continue;
    (negative ? parsed.exclude : parsed.include).push(token);
    parsed.empty = false;
  }
  return parsed;
}

const baseBlobCache = new WeakMap();
const codeBlobCache = new WeakMap();

function baseBlob(item) {
  let blob = baseBlobCache.get(item);
  if (blob === undefined) {
    blob = normalize([item.name, item.id, item.category, ...(item.terms || [])].join(' '));
    baseBlobCache.set(item, blob);
  }
  return blob;
}

function codeBlob(item) {
  let blob = codeBlobCache.get(item);
  if (blob === undefined) {
    blob = normalize(`${item.html || ''} ${item.css || ''}`);
    codeBlobCache.set(item, blob);
  }
  return blob;
}

export function matchesQuery(item, parsed) {
  if (parsed.empty) return true;
  const base = baseBlob(item);

  if (parsed.include.some(t => !base.includes(t))) return false;
  if (parsed.exclude.some(t => base.includes(t))) return false;

  if (parsed.cat.length) {
    const cat = normalize(item.category);
    if (parsed.cat.some(t => !cat.includes(t))) return false;
  }
  if (parsed.code.length) {
    const code = codeBlob(item);
    if (parsed.code.some(t => !code.includes(t))) return false;
  }
  return true;
}
