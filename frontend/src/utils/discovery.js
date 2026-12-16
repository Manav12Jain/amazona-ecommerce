export function readPreference(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function savePreference(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The current page can still use its state if browser storage is unavailable.
  }
}

export function searchHistory(history, value) {
  const term = value.trim();
  if (!term) return history;
  return [term, ...history.filter((q) => q.toLowerCase() !== term.toLowerCase())].slice(0, 8);
}

export function categoryPath(category) {
  return '/search/category/' + encodeURIComponent(category);
}

export function resultsPath(current, update) {
  const { name, category, min, max, rating, order, brand, size, discount, availability } = {
    ...current, ...update,
  };
  const path = categoryPath(category) + '/name/' + encodeURIComponent(name)
    + `/min/${min}/max/${max}/rating/${rating}/order/${order}/pageNumber/${update.page || 1}`;
  const query = new URLSearchParams();
  Object.entries({ brand, size, discount, availability }).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  return query.toString() ? path + '?' + query : path;
}
