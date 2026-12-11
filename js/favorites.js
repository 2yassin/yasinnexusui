/**
 * favorites.js - Favorites Store (Phase 5)
 * تخزين محلي للمفضلة بالمعرّفات، مستقل عن السلة.
 */

const STORAGE_KEY = 'nexusui_favorites';
let favorites = new Set();

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  if (Array.isArray(saved)) favorites = new Set(saved.filter(id => typeof id === 'string'));
} catch (e) {
  console.warn('[NexusUI] Could not load favorites:', e);
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...favorites]));
  } catch (e) {
    console.warn('[NexusUI] Could not save favorites:', e);
  }
}

export function isFavorite(id) {
  return favorites.has(id);
}

export function favoritesCount() {
  return favorites.size;
}

/** يبدّل حالة المفضلة ويعيد الحالة الجديدة */
export function toggleFavorite(id) {
  const nowFav = !favorites.has(id);
  if (nowFav) favorites.add(id);
  else favorites.delete(id);
  persist();
  window.dispatchEvent(new CustomEvent('nexus:favorites-changed', { detail: { id, favorite: nowFav } }));
  return nowFav;
}
