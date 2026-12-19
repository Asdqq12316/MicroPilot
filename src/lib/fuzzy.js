// Fuzzy matcher used by the command palette and quick open.
export function fuzzyMatch(query, text) {
  const q = String(query || '').toLowerCase().trim();
  const t = String(text || '');
  if (!q) return { score: 0, indices: [] };
  const lower = t.toLowerCase();
  let qi = 0;
  let prev = -2;
  let score = 0;
  const indices = [];
  for (let i = 0; i < lower.length && qi < q.length; i++) {
    if (lower[i] === q[qi]) {
      indices.push(i);
      score += 10;
      if (i === prev + 1) score += 9;
      if (i === 0 || /[\s/\\._\-:]/.test(lower[i - 1])) score += 7;
      prev = i;
      qi++;
    }
  }
  if (qi < q.length) return null;
  score -= Math.floor(t.length / 16);
  return { score, indices };
}

export function filterByFuzzy(items, query, keyFn) {
  const q = String(query || '').trim();
  if (!q) return items.map((item) => ({ item, score: 0, indices: [] }));
  const out = [];
  for (const item of items) {
    const m = fuzzyMatch(q, keyFn(item));
    if (m) out.push({ item, score: m.score, indices: m.indices });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}
