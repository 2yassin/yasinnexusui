/**
 * perf.js - Off-Screen Animation Freezing (Phase 6)
 * IntersectionObserver يضيف .is-offscreen للبطاقات خارج الشاشة،
 * وتقوم enhancements.css بتجميد حركاتها (animation-play-state: paused).
 */

let animObserver = null;

function getObserver() {
  if (!('IntersectionObserver' in window)) return null;
  if (!animObserver) {
    animObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
      });
    }, { rootMargin: '160px 0px' });
  }
  return animObserver;
}

export function observeCard(card) {
  const io = getObserver();
  if (io) io.observe(card);
}

/** يفصل كل المراقبة (يُستدعى عند إعادة رسم القائمة) */
export function resetCardObserver() {
  if (animObserver) {
    animObserver.disconnect();
    animObserver = null;
  }
}

/**
 * يراقب عنصراً حارساً في نهاية القائمة لتحميل الدفعة التالية تلقائياً.
 * يعيد دالة لإلغاء المراقبة.
 */
export function watchSentinel(el, onVisible) {
  if (!('IntersectionObserver' in window)) return () => {};
  const io = new IntersectionObserver((entries) => {
    if (entries.some(e => e.isIntersecting)) onVisible();
  }, { rootMargin: '600px 0px' });
  io.observe(el);
  return () => io.disconnect();
}
