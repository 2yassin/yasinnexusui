/**
 * renderer.js - Unified Platform Renderer, Section Switching, and Dynamic Real-Time Counters
 */

import { openModal, showToast } from './modal.js';
import { ICONIFY_LIBRARIES, ensureIconifyLibrary, applyIconifyState, buildCustomSvg } from './iconify-lib.js';
import { openIconifyEditor } from './iconify-editor.js';
import { toggleBasket, isInBasket } from './basket.js';
import { parseQuery, matchesQuery } from './search.js';
import { isFavorite, toggleFavorite, favoritesCount } from './favorites.js';
import { observeCard, resetCardObserver, watchSentinel } from './perf.js';

let buttonsData = [];
let animationsData = [];
let iconsData = [];
let faData = [];
let iconifyData = [];
let lastIconifyLibrary = ICONIFY_LIBRARIES[0].prefix;
let iconifyLoadToken = 0;

// عرض تدريجي (Chunk Rendering): دفعة أولية 30 عنصراً ثم دفعات عند الاقتراب من النهاية
const PAGE_SIZE = 30;
const LIB_PAGE_SIZE = 60; // أقسام المكتبات الكبيرة (آلاف العناصر)
let currentItems = [];
let renderedCount = 0;
let stopSentinel = null;
let sortMode = 'default';
let favOnly = false;
const SECTIONS = ['buttons', 'animations', 'icons', 'fa', 'iconify'];

let activeSection = 'buttons'; // 'buttons' | 'animations' | 'icons' | 'fa' | 'iconify'
let currentCategory = 'all';
let currentSearchQuery = '';

const showcase = document.getElementById('showcase');
const searchInput = document.getElementById('searchInput');
const searchClearBtn = document.getElementById('searchClearBtn');
const categoriesContainer = document.getElementById('categoriesContainer');
const resultCountEl = document.getElementById('resultCount');
const heroDynamicCount = document.getElementById('heroDynamicCount');
const heroDynamicText = document.getElementById('heroDynamicText');
const heroSubtitle = document.getElementById('heroSubtitle');

// Category definitions for each section
const BUTTON_CATEGORIES = [
  { id: 'all', name: 'الكل', icon: 'fas fa-th' },
  { id: 'gradient', name: 'تدرجات', icon: 'fas fa-palette' },
  { id: 'neon', name: 'نيون', icon: 'fas fa-bolt' },
  { id: '3d', name: 'ثلاثي الأبعاد', icon: 'fas fa-cube' },
  { id: 'borders', name: 'حدود وإطارات', icon: 'fas fa-border-style' },
  { id: 'animations', name: 'حركات وتفاعلات', icon: 'fas fa-running' },
  { id: 'social', name: 'سوشيال ميديا', icon: 'fas fa-share-alt' },
  { id: 'typography', name: 'نصوص وطباعة', icon: 'fas fa-font' },
  { id: 'shapes', name: 'أشكال هندسية', icon: 'fas fa-shapes' },
  { id: 'creative', name: 'تصاميم إبداعية', icon: 'fas fa-magic' }
];

const ANIMATION_CATEGORIES = [
  { id: 'all', name: 'الكل', icon: 'fas fa-th' },
  { id: 'loaders', name: 'تحميل ودوران', icon: 'fas fa-sync-alt' },
  { id: 'pulse-glow', name: 'وميض ونبض', icon: 'fas fa-lightbulb' },
  { id: 'geometrics', name: 'حركات هندسية', icon: 'fas fa-shapes' },
  { id: 'icons-texts', name: 'نصوص وأيقونات', icon: 'fas fa-font' }
];

const ICON_CATEGORIES = [
  { id: 'all', name: 'الكل', icon: 'fas fa-th' },
  { id: 'rotate', name: 'دوران وتأرجح', icon: 'fas fa-sync-alt' },
  { id: 'pulse', name: 'نبض وتكبير', icon: 'fas fa-lightbulb' },
  { id: 'move', name: 'حركة وارتداد', icon: 'fas fa-arrows-alt' },
  { id: 'skew', name: 'ميلان', icon: 'fas fa-shapes' }
];

const FA_CATEGORIES = [
  { id: 'all', name: 'الكل', icon: 'fas fa-th' },
  { id: 'solid', name: 'Solid', icon: 'fas fa-circle' },
  { id: 'regular', name: 'Regular', icon: 'far fa-circle' },
  { id: 'brands', name: 'Brands', icon: 'fab fa-github' },
  { id: 'custom', name: 'حصرية', icon: 'fas fa-crown' }
];

// تصنيفات قسم Iconify = المكتبات نفسها (تُحمَّل عند الاختيار)
const IFY_CATEGORIES = ICONIFY_LIBRARIES.map(lib => ({
  id: lib.prefix,
  name: lib.name,
  icon: 'fas fa-layer-group'
}));

const CATEGORIES_BY_SECTION = {
  buttons: BUTTON_CATEGORIES,
  animations: ANIMATION_CATEGORIES,
  icons: ICON_CATEGORIES,
  fa: FA_CATEGORIES,
  iconify: IFY_CATEGORIES
};

/**
 * Get active collection list
 */
function getCurrentCollection() {
  if (activeSection === 'animations') return animationsData;
  if (activeSection === 'icons') return iconsData;
  if (activeSection === 'fa') return faData;
  if (activeSection === 'iconify') return iconifyData;
  return buttonsData;
}

/**
 * Filter + sort items based on section, category, advanced query, favorites
 */
export function getFilteredItems() {
  const collection = getCurrentCollection();
  const parsed = parseQuery(currentSearchQuery);

  const list = collection.filter(item => {
    if (currentCategory !== 'all' && item.category !== currentCategory) return false;
    if (favOnly && !isFavorite(item.id)) return false;
    return matchesQuery(item, parsed);
  });

  if (sortMode === 'name') {
    list.sort((x, y) => String(x.name).localeCompare(String(y.name), 'ar'));
  } else if (sortMode === 'category') {
    list.sort((x, y) => String(x.category).localeCompare(String(y.category)) ||
      String(x.name).localeCompare(String(y.name), 'ar'));
  } else if (sortMode === 'favorites') {
    list.sort((x, y) => Number(isFavorite(y.id)) - Number(isFavorite(x.id)));
  }
  return list;
}

/**
 * Render category filter chips based on active section
 */
async function loadIconifyCategory(prefix) {
  const token = ++iconifyLoadToken;
  lastIconifyLibrary = prefix;
  iconifyData = [];
  showcase.innerHTML = '<div class="ify-status"><i class="fas fa-spinner fa-spin"></i> جاري تحميل الأيقونات...</div>';

  try {
    const items = await ensureIconifyLibrary(prefix);
    if (token !== iconifyLoadToken || activeSection !== 'iconify') return;
    iconifyData = items;
  } catch (err) {
    console.warn('[NexusUI] Iconify load failed:', err);
    if (token !== iconifyLoadToken) return;
    showcase.innerHTML = '<div class="ify-status ify-status--error"><i class="fas fa-exclamation-triangle"></i> تعذر تحميل المكتبة، تأكد من اتصال الإنترنت.</div>';
    return;
  }
  renderCards();
}

export function renderCategoryChips() {
  if (!categoriesContainer) return;

  const cats = CATEGORIES_BY_SECTION[activeSection];
  categoriesContainer.innerHTML = '';

  const fragment = document.createDocumentFragment();

  cats.forEach(cat => {
    const chip = document.createElement('button');
    chip.className = `filter-chip ${cat.id === currentCategory ? 'active' : ''}`;
    chip.dataset.category = cat.id;
    chip.innerHTML = `<i class="${cat.icon}"></i> ${cat.name}`;

    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentCategory = cat.id;
      if (activeSection === 'iconify') {
        loadIconifyCategory(cat.id);
      } else {
        renderCards();
      }
    });

    fragment.appendChild(chip);
  });

  categoriesContainer.appendChild(fragment);
}

/**
 * Update Dynamic Real-Time Hero Counter & Texts
 */
export function updateHeroCounter(filteredCount, totalCount) {
  if (heroDynamicCount) {
    heroDynamicCount.textContent = filteredCount;
  }

  if (heroDynamicText) {
    if (activeSection === 'buttons') {
      heroDynamicText.textContent = 'زر احترافي بتصاميم حديثة';
    } else if (activeSection === 'iconify') {
      heroDynamicText.textContent = 'أيقونة من مكتبات Iconify';
    } else if (activeSection === 'fa') {
      heroDynamicText.textContent = 'أيقونة من مكتبة Font Awesome';
    } else if (activeSection === 'icons') {
      heroDynamicText.textContent = 'أيقونة SVG بحركات متنوعة';
    } else {
      heroDynamicText.textContent = 'حركة وتأثير CSS تفاعلي';
    }
  }

  if (heroSubtitle) {
    if (activeSection === 'buttons') {
      heroSubtitle.textContent = 'معرض تفاعلي شامل • فلترة وبحث حي • استعراض وتخصيص الأكواد • سلة تجميع بصرية ذكية';
    } else if (activeSection === 'iconify') {
      heroSubtitle.textContent = '12 مكتبة أيقونات عالمية • تُحمَّل عند الاختيار • نسخ فوري للكود • حفظ في السلة';
    } else if (activeSection === 'fa') {
      heroSubtitle.textContent = 'آلاف الأيقونات الجاهزة • Solid وRegular وBrands وحصرية • نسخ فوري للكود • حفظ في السلة';
    } else if (activeSection === 'icons') {
      heroSubtitle.textContent = 'أيقونات SVG متحركة • دوران ونبض وارتداد وميلان • نسخ الكود وتصدير فوري • سلة تجميع بصرية ذكية';
    } else {
      heroSubtitle.textContent = 'مكتبة حركية متكاملة • لودرز وحلقات دوران • وميض ونبض • حركات هندسية ونصوص وأيقونات حية';
    }
  }

  const unitName = activeSection === 'buttons' ? 'زر' : ((activeSection === 'icons' || activeSection === 'fa' || activeSection === 'iconify') ? 'أيقونة' : 'حركة');
  if (resultCountEl) {
    resultCountEl.textContent = `عرض ${filteredCount} من أصل ${totalCount} ${unitName}`;
  }
}

/**
 * Build one card element
 */
function createCard(item) {
  const isFa = activeSection === 'fa';
  const isIfy = activeSection === 'iconify';
  const isLib = isFa || isIfy;

  const card = document.createElement('div');
  card.className = 'effect';
  card.style.setProperty('--accent', item.accent || '#48dbfb');
  card.dataset.id = item.id;

  // Card Stage
  const stage = document.createElement('div');
  stage.className = isFa ? 'card-stage card-stage--fa' : (isIfy ? 'card-stage card-stage--ify' : 'card-stage');
  stage.innerHTML = (isFa && item.svg) ? item.svg : item.html;

  // حركة عشوائية لأيقونات Iconify (من 12 حركة) بمدة وتأخير عشوائيين
  const iconEl = isIfy ? stage.querySelector('iconify-icon') : null;
  if (iconEl) {
    iconEl.classList.add(`anim-${1 + Math.floor(Math.random() * 12)}`);
    iconEl.style.animationDuration = (0.8 + Math.random() * 1.7).toFixed(2) + 's';
    iconEl.style.animationDelay = (-Math.random() * 2).toFixed(2) + 's';
  }
  card.appendChild(stage);

  // Card Footer
  const footer = document.createElement('div');
  footer.className = 'card-footer';

  const meta = document.createElement('div');
  meta.className = 'card-meta';
  const title = document.createElement('div');
  title.className = 'card-title';
  title.textContent = item.name;
  const tag = document.createElement('div');
  tag.className = 'card-cat-tag';
  tag.textContent = item.category;
  meta.append(title, tag);
  footer.appendChild(meta);

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  // Favorite Button (Phase 5)
  const favBtn = document.createElement('button');
  const fav = isFavorite(item.id);
  favBtn.className = `btn-card-action btn-fav ${fav ? 'is-fav' : ''}`;
  favBtn.title = fav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة';
  favBtn.setAttribute('aria-pressed', String(fav));
  favBtn.innerHTML = `<i class="${fav ? 'fas' : 'far'} fa-heart"></i>`;
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const nowFav = toggleFavorite(item.id);
    favBtn.classList.toggle('is-fav', nowFav);
    favBtn.title = nowFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة';
    favBtn.setAttribute('aria-pressed', String(nowFav));
    favBtn.innerHTML = `<i class="${nowFav ? 'fas' : 'far'} fa-heart"></i>`;
    showToast(nowFav ? 'أُضيف إلى المفضلة' : 'أُزيل من المفضلة');
    // في وضع «المفضلة فقط» تختفي البطاقة فور إزالتها
    if (favOnly && !nowFav) {
      card.remove();
      currentItems = currentItems.filter(i => i.id !== item.id);
      renderedCount = Math.max(0, renderedCount - 1);
      if (currentItems.length === 0) renderCards();
      else updateHeroCounter(currentItems.length, getCurrentCollection().length);
    }
  });
  actions.appendChild(favBtn);

  // Code Button
  const codeBtn = document.createElement('button');
  codeBtn.className = 'btn-card-action btn-view-code';
  codeBtn.title = 'عرض الكود وتفاصيل العنصر';
  codeBtn.innerHTML = '<i class="fas fa-code"></i>';
  codeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openModal(item);
  });
  actions.appendChild(codeBtn);

  // Edit Button (قسم Iconify): تخصيص الحجم واللون والخلفية والظل
  if (isIfy) {
    const editBtn = document.createElement('button');
    editBtn.className = `btn-card-action btn-edit-ify ${item.custom ? 'edited' : ''}`;
    editBtn.title = 'تخصيص الأيقونة';
    editBtn.innerHTML = '<i class="fas fa-sliders-h"></i>';
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openIconifyEditor(item, (state) => {
        applyIconifyState(item, state);
        window.dispatchEvent(new CustomEvent('nexus:item-updated', { detail: { item } }));
        renderCards();
      });
    });
    actions.appendChild(editBtn);
  }

  // Quick Copy Button (قسم مكتبة الأيقونات فقط)
  if (isLib) {
    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn-card-action btn-copy-quick';
    copyBtn.title = 'نسخ كود الأيقونة';
    copyBtn.innerHTML = '<i class="fas fa-copy"></i>';
    copyBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(item.inline || item.html);
        copyBtn.classList.add('copied');
        showToast(item.category === 'custom' ? '✓ تم نسخ كود SVG الحصري!' : '✓ تم نسخ كود الأيقونة!');
        setTimeout(() => copyBtn.classList.remove('copied'), 800);
      } catch (err) {
        showToast('تعذر النسخ، تأكد من فتح الصفحة عبر http/https');
      }
    });
    actions.appendChild(copyBtn);

    if ((item.svg && item.category !== 'custom') || item.svgUrl) {
      const svgBtn = document.createElement('button');
      svgBtn.className = 'btn-card-action btn-copy-svg';
      svgBtn.title = 'نسخ كود SVG';
      svgBtn.innerHTML = '<i class="fas fa-vector-square"></i>';
      svgBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          let svgText = item.svg || await (await fetch(item.svgUrl)).text();
          if (isIfy && item.custom) svgText = buildCustomSvg(svgText, item.custom);
          await navigator.clipboard.writeText(svgText);
          svgBtn.classList.add('copied');
          showToast('✓ تم نسخ كود SVG!');
          setTimeout(() => svgBtn.classList.remove('copied'), 800);
        } catch (err) {
          showToast('تعذر النسخ، تأكد من فتح الصفحة عبر http/https');
        }
      });
      actions.appendChild(svgBtn);
    }
  }

  // Add to Basket Button
  const basketBtn = document.createElement('button');
  const inBasket = isInBasket(item.id);
  basketBtn.className = `btn-card-action btn-add-basket ${inBasket ? 'in-basket' : ''}`;
  basketBtn.dataset.id = item.id;
  basketBtn.title = inBasket ? 'إزالة من السلة' : 'إضافة إلى السلة';
  basketBtn.innerHTML = inBasket ? '<i class="fas fa-check"></i>' : '<i class="fas fa-bookmark"></i>';
  basketBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleBasket(item, basketBtn);
  });
  actions.appendChild(basketBtn);

  footer.appendChild(actions);
  card.appendChild(footer);

  observeCard(card); // تجميد الحركة خارج الشاشة
  return card;
}

function stopWatching() {
  if (stopSentinel) { stopSentinel(); stopSentinel = null; }
}

/**
 * Append the next chunk of cards (Chunk Rendering)
 */
function appendChunk() {
  const isLib = activeSection === 'fa' || activeSection === 'iconify';
  const size = isLib ? LIB_PAGE_SIZE : PAGE_SIZE;

  stopWatching();
  showcase.querySelector('.load-more-wrap')?.remove();

  const end = Math.min(renderedCount + size, currentItems.length);
  const fragment = document.createDocumentFragment();
  for (let i = renderedCount; i < end; i++) {
    fragment.appendChild(createCard(currentItems[i]));
  }
  renderedCount = end;

  const remaining = currentItems.length - renderedCount;
  if (remaining > 0) {
    const wrap = document.createElement('div');
    wrap.className = 'load-more-wrap';
    const moreBtn = document.createElement('button');
    moreBtn.className = 'btn-load-more';
    moreBtn.textContent = `عرض المزيد (${remaining} متبقية)`;
    moreBtn.addEventListener('click', appendChunk);
    wrap.appendChild(moreBtn);
    fragment.appendChild(wrap);
    showcase.appendChild(fragment);
    stopSentinel = watchSentinel(wrap, appendChunk);
  } else {
    showcase.appendChild(fragment);
  }
}

/**
 * Render Cards into the #showcase container
 */
export function renderCards() {
  if (!showcase) return;

  stopWatching();
  resetCardObserver();

  currentItems = getFilteredItems();
  renderedCount = 0;
  showcase.innerHTML = '';
  showcase.dataset.section = activeSection;

  updateHeroCounter(currentItems.length, getCurrentCollection().length);

  if (currentItems.length === 0) {
    const msg = favOnly
      ? { icon: 'fa-heart', h: 'لا توجد عناصر في المفضلة بعد', p: 'اضغط على أيقونة القلب في أي بطاقة لحفظها هنا.' }
      : { icon: 'fa-search', h: 'لم يتم العثور على نتائج مطابقة', p: 'جرّب كلمات أخرى، أو احذف شرط الاستبعاد (-)، أو اختر تصنيفاً مختلفاً.' };
    showcase.innerHTML = `
      <div class="empty-state">
        <i class="fas ${msg.icon}"></i>
        <h3>${msg.h}</h3>
        <p>${msg.p}</p>
      </div>`;
    return;
  }

  appendChunk();
}

/**
 * Sync nav active state + aria-current
 */
function syncNavState() {
  document.querySelectorAll('.nav-link-btn, .mobile-nav-link').forEach(btn => {
    const on = btn.dataset.view === activeSection;
    btn.classList.toggle('active', on);
    if (on) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
}

function sectionFromHash() {
  const name = location.hash.replace('#', '');
  return SECTIONS.includes(name) ? name : null;
}

/**
 * Switch Active Section
 */
export function switchSection(section) {
  if (activeSection === section || !SECTIONS.includes(section)) return;
  activeSection = section;
  currentCategory = section === 'iconify' ? lastIconifyLibrary : 'all';

  if (location.hash !== `#${section}`) location.hash = section; // يتيح زر الرجوع
  syncNavState();
  renderCategoryChips();
  if (section === 'iconify') {
    loadIconifyCategory(currentCategory);
  } else {
    renderCards();
  }
  window.scrollTo({ top: 0 });
}

function updateFavCount() {
  const el = document.getElementById('favCount');
  if (el) el.textContent = favoritesCount();
}

/**
 * Initialize Renderer Engine
 */
export function initRenderer(buttons, animations, icons = [], fa = []) {
  buttonsData = buttons;
  animationsData = animations;
  iconsData = icons;
  faData = fa;

  // القسم الأولي من الرابط (#icons ...)
  const fromHash = sectionFromHash();
  if (fromHash) activeSection = fromHash;
  if (activeSection === 'iconify') currentCategory = lastIconifyLibrary;

  // Search (debounced) + advanced syntax
  let searchTimer;
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentSearchQuery = e.target.value;
      if (searchClearBtn) searchClearBtn.style.display = currentSearchQuery ? 'block' : 'none';
      clearTimeout(searchTimer);
      searchTimer = setTimeout(renderCards, 120);
    });
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      currentSearchQuery = '';
      searchClearBtn.style.display = 'none';
      searchInput.focus();
      renderCards();
    });
  }

  // Sort + favorites-only (Phase 5)
  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => { sortMode = sortSelect.value; renderCards(); });
  }
  const favOnlyBtn = document.getElementById('favOnlyBtn');
  if (favOnlyBtn) {
    favOnlyBtn.addEventListener('click', () => {
      favOnly = !favOnly;
      favOnlyBtn.classList.toggle('active', favOnly);
      favOnlyBtn.setAttribute('aria-pressed', String(favOnly));
      renderCards();
    });
  }
  window.addEventListener('nexus:favorites-changed', updateFavCount);
  updateFavCount();

  // Section switcher listeners
  document.querySelectorAll('.nav-link-btn, .mobile-nav-link').forEach(link => {
    link.addEventListener('click', () => {
      const targetSection = link.dataset.view;
      if (targetSection) {
        switchSection(targetSection);
        const overlay = document.getElementById('mobileDrawerOverlay');
        const hamburger = document.getElementById('hamburgerBtn');
        if (overlay) overlay.classList.remove('open');
        if (hamburger) hamburger.classList.remove('open');
        document.body.style.overflow = '';
      }
    });
  });

  // زر الرجوع/الأمام في المتصفح
  window.addEventListener('hashchange', () => {
    const target = sectionFromHash();
    if (target) switchSection(target);
  });

  // Initial render
  syncNavState();
  renderCategoryChips();
  if (activeSection === 'iconify') loadIconifyCategory(currentCategory);
  else renderCards();
}
