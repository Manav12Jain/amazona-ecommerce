// Fit a TF-IDF nearest-neighbor model to the current catalog. Refit when a new
// request reads the catalog so drafts, availability and prices never go stale.
const aliases = new Map([
  ['trousers', 'pant'], ['trouser', 'pant'], ['slacks', 'pant'],
  ['tees', 'shirt'], ['tee', 'shirt'], ['tshirt', 'shirt'], ['grey', 'gray'],
]);

function words(text) {
  return (String(text || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
    .map((word) => aliases.get(word) || (word.length > 3 ? word.replace(/s$/, '') : word));
}

function features(product) {
  const terms = new Map();
  const add = (text, weight) => {
    for (const term of words(text)) terms.set(term, (terms.get(term) || 0) + weight);
  };
  add(product.name, 3);
  add(product.category, 6);
  add(product.brand, 3);
  add(product.description, 0.12);
  for (const item of product.specifications || []) add(item.value, 1);
  for (const item of product.variants || []) {
    if (item.countInStock) add([item.size, item.color, item.storage].join(' '), 0.5);
  }
  return terms;
}

function similarity(left, right) {
  let sum = 0;
  for (const [term, weight] of left) sum += weight * (right.get(term) || 0);
  return sum;
}

function fit(catalog) {
  const frequency = new Map();
  const documents = catalog.map(features);
  for (const doc of documents) {
    for (const term of doc.keys()) frequency.set(term, (frequency.get(term) || 0) + 1);
  }
  function vector(terms) {
    const values = new Map();
    let norm = 0;
    for (const [term, count] of terms) {
      if (!frequency.has(term)) continue;
      const idf = 1 + Math.log((catalog.length + 1) / (frequency.get(term) + 1));
      const weight = idf * Math.log1p(count);
      values.set(term, weight);
      norm += weight ** 2;
    }
    for (const [term, weight] of values) values.set(term, weight / Math.sqrt(norm));
    return values;
  }
  return { vector, rows: catalog.map((item, i) => ({ item, vector: vector(documents[i]) })) };
}

export function card(item) {
  const { _id, name, image, price, originalPrice, discount, flash } = item;
  return { _id, name, image, price, originalPrice, discount, flash };
}

export function rank(catalog, ids, excluded = ids, pairs = new Map()) {
  const seeds = new Map(ids.map((id, index) => [String(id), 1 / Math.sqrt(1 + index)]));
  const hidden = new Set(excluded.map(String));
  const { rows } = fit(catalog);
  const profile = new Map();
  const liked = rows.filter(({ item }) => seeds.has(String(item._id)));
  if (!liked.length) return [];
  for (const { item, vector } of liked) {
    for (const [term, weight] of vector) {
      profile.set(term, (profile.get(term) || 0) + weight * seeds.get(String(item._id)));
    }
  }
  // Preserve the existing category/brand boundary unless repeated purchases
  // link two products (for example, a camera and its case).
  const related = (item) => pairs.has(String(item._id)) || liked.some(({ item: seed }) =>
    (seed.category && seed.category === item.category) || (seed.brand && seed.brand === item.brand));
  return rows.filter(({ item }) => item.countInStock && !hidden.has(String(item._id)) && related(item))
    .map(({ item, vector }) => {
      const coPurchases = pairs.get(String(item._id)) || 0;
      const relevance = similarity(vector, profile);
      const priceFit = Math.max(...liked.map(({ item: seed }) =>
        1 / (1 + Math.abs(item.price - seed.price) / Math.max(1, seed.price))));
      return { item, score: relevance * (0.85 + 0.15 * priceFit) + 0.35 * Math.log1p(coPurchases) };
    })
    .sort((a, b) => b.score - a.score || b.item.rating - a.item.rating)
    .slice(0, 8).map(({ item }) => card(item));
}

const ignore = new Set(('a an the i me my find get has is it in of and or with by for to from show want ' +
  'please can could you do have need recommend recommendation give looking product item which ' +
  'cheapest cheaper affordable low lowest expensive highest top rated best popular buy available ' +
  'under below over above than le up at most least dollar budget price cost between around ' +
  'deal sale discount discounted compare these them those only one option more something similar ' +
  'what how much good like size color any stock all shop help suggest difference range are there ' +
  'does come would tell about also some out within their pair see cheap versus vs ' +
  'priced costing colour offer on selling just really').split(' '));

export function answer(catalog, question, context = []) {
  const text = question.toLowerCase().replace(/\$/g, '').trim();
  const ids = new Set(context.map(String));
  const comparing = /\b(compare|difference|versus|vs)\b/.test(text);
  const inexpensive = /\b(cheap\w*|lowest|affordable|low price)\b/.test(text);
  const deals = /\b(deals?|discount\w*|sales?)\b/.test(text);
  const range = text.match(/between\s+(\d+(?:\.\d+)?)\s+and\s+(\d+(?:\.\d+)?)/);
  const max = range?.[2] ?? text.match(/(?:under|below|up to|at most|less than|budget(?: of)?)\s*(\d+(?:\.\d+)?)/)?.[1];
  const min = range?.[1] ?? text.match(/(?:above|over|at least|more than)\s*(\d+(?:\.\d+)?)/)?.[1];
  const ceiling = max === undefined ? Infinity : Number(max) - (/\b(under|below|less than)\b/.test(text) ? 0.01 : 0);
  const floor = Number(min || 0) + (/\b(above|over|more than)\b/.test(text) ? 0.01 : 0);
  const model = fit(catalog);
  const query = words(text.replace(/\bt[ -]shirts?\b/g, 'tshirt')
    .replace(/\b(what|it|that)['’]s\b/g, '$1').replace(/\bi['’](m|d)\b/g, 'i')).filter((word) => !ignore.has(word) && !/^\d+$/.test(word));
  const wanted = model.vector(new Map(query.map((word) => [word, 1])));
  // The ranker drops terms outside its vocabulary. A shopper's requested
  // attributes must still be satisfied, even when the category is familiar.
  if (query.some((term) => !wanted.has(term)) && (wanted.size || ids.size)) {
    return { message: 'No in-stock matches for all requested details. Try a different product or option.', items: [] };
  }
  const follow = ids.size && ((!wanted.size && !query.length) || /\b(these|those|them|only|ones|cheaper)\b/.test(text));
  const available = catalog.filter((p) => ids.has(String(p._id)));
  const lower = /\bcheaper\b/.test(text) && available.length
    ? Math.max(...available.map((p) => p.price)) - 0.01 : Infinity;
  const broad = max || min || inexpensive || deals || comparing || /\b(recommend|best|popular|top|all)\b/.test(text);
  if (!wanted.size && !follow && (!broad || query.length)) {
    return { message: 'Try a product, brand or budget, such as “shirts under $150”. I can also compare matches.', items: [] };
  }
  const matches = [];
  const terms = [...wanted.keys()];
  const optionTerms = (v) => words([v.color, v.size, v.storage].join(' '));
  for (const { item, vector } of model.rows) {
    if (!item.countInStock || (follow && !ids.has(String(item._id))) || (deals && !item.discount)) continue;
    if (terms.length && !(comparing ? terms.some((w) => vector.has(w)) : terms.every((w) => vector.has(w)))) continue;
    const options = item.variants?.length ? item.variants : [item];
    // Match all requested options on one purchasable variant, even if a
    // sold-out color also appears in the product title.
    const variantTerms = terms.filter((w) => item.variants?.some((v) => optionTerms(v).includes(w)));
    const option = options.filter((v) => v.countInStock && v.price >= floor
      && v.price <= Math.min(ceiling, lower)
      && variantTerms.every((w) => optionTerms(v).includes(w)))
      .sort((a, b) => a.price - b.price)[0];
    if (!option) continue;
    const result = { ...card(item), price: option.price, rating: item.rating, count: option.countInStock };
    if (option !== item) Object.assign(result, { originalPrice: option.originalPrice, variant: option._id, label: option.label, image: option.image || item.image });
    const score = similarity(wanted, vector) + (item.rating || 0) / 40;
    matches.push({ ...result, score });
  }
  matches.sort((a, b) => inexpensive || comparing ? a.price - b.price : b.score - a.score || a.price - b.price);
  const items = matches.slice(0, 6);
  if (!items.length) return { message: 'No in-stock matches. Try a different product or a higher budget.', items };
  const [first, second] = items;
  const message = comparing && second
    ? first.name + ' is ' + (first.price === second.price ? 'the same price as ' :
      '$' + (second.price - first.price).toFixed(2) + ' less than ') + second.name + '.'
    : (inexpensive ? 'Lowest price' : 'My top match') + ' is ' + first.name + ' at $' +
      first.price.toFixed(2) + '. ' + first.count + ' in stock.';
  return { message, items };
}
