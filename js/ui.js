/**
 * ui.js - Navigation chrome & display preferences (Phases 1-2)
 * الزر العائم للأعلى، ظل الشريط العلوي، اختصارات لوحة المفاتيح،
 * ونمط العرض / خلفية المعاينة / إيقاف الحركات (تُحفظ محلياً).
 */

const PREFS_KEY = 'nexusui_prefs';
const defaults = { view: 'comfortable', stageBg: 'dark', paused: false };

function loadPrefs() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return { ...defaults };
  }
}

function savePrefs(prefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
}

export function initUI() {
  const showcase = document.getElementById('showcase');
  const navbar = document.querySelector('.navbar');
  const backToTop = document.getElementById('backToTop');
  const searchInput = document.getElementById('searchInput');
  const pauseBtn = document.getElementById('pauseAnimBtn');
  const prefs = loadPrefs();

  /* ---------- Display preferences ---------- */
  function applyPrefs() {
    if (showcase) {
      showcase.dataset.view = prefs.view;
      showcase.dataset.stageBg = prefs.stageBg;
    }
    document.body.classList.toggle('anim-paused', prefs.paused);
    document.querySelectorAll('[data-view-mode]').forEach(b =>
      b.classList.toggle('active', b.dataset.viewMode === prefs.view));
    document.querySelectorAll('[data-stage-bg]').forEach(b =>
      b.classList.toggle('active', b.dataset.stageBg === prefs.stageBg));
    if (pauseBtn) {
      pauseBtn.setAttribute('aria-pressed', String(prefs.paused));
      pauseBtn.classList.toggle('active', prefs.paused);
      pauseBtn.querySelector('i').className = prefs.paused ? 'fas fa-play' : 'fas fa-pause';
      pauseBtn.querySelector('span').textContent = prefs.paused ? 'تشغيل الحركات' : 'إيقاف الحركات';
    }
  }

  document.querySelectorAll('[data-view-mode]').forEach(btn =>
    btn.addEventListener('click', () => { prefs.view = btn.dataset.viewMode; savePrefs(prefs); applyPrefs(); }));
  document.querySelectorAll('[data-stage-bg]').forEach(btn =>
    btn.addEventListener('click', () => { prefs.stageBg = btn.dataset.stageBg; savePrefs(prefs); applyPrefs(); }));
  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => { prefs.paused = !prefs.paused; savePrefs(prefs); applyPrefs(); });
  }
  applyPrefs();

  /* ---------- Scroll chrome ---------- */
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      if (navbar) navbar.classList.toggle('scrolled', y > 8);
      if (backToTop) backToTop.classList.toggle('show', y > 700);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (backToTop) {
    backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* ---------- Keyboard shortcuts ---------- */
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && searchInput) {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    } else if (e.key === 'Escape' && e.target === searchInput && searchInput.value) {
      e.preventDefault();
      searchInput.value = '';
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}
