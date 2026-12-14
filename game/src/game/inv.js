import { ITEMS } from './data.js';

// A bag is an array of stacks {id, n}. Slots = number of stacks allowed.
export function bagCount(bag, id) { let n = 0; for (const s of bag) if (s.id === id) n += s.n; return n; }
export function bagWeight(bag) { let w = 0; for (const s of bag) w += (ITEMS[s.id]?.w || 0) * s.n; return w; }
export function bagAdd(bag, id, n, slots) {
  const st = ITEMS[id]?.stack || 1;
  for (const s of bag) if (s.id === id && s.n < st) { const k = Math.min(n, st - s.n); s.n += k; n -= k; if (!n) return 0; }
  while (n > 0 && bag.length < slots) { const k = Math.min(n, st); bag.push({ id, n: k }); n -= k; }
  return n; // leftover
}
export function bagRemove(bag, id, n) {
  for (let i = bag.length - 1; i >= 0 && n > 0; i--) if (bag[i].id === id) { const k = Math.min(n, bag[i].n); bag[i].n -= k; n -= k; if (!bag[i].n) bag.splice(i, 1); }
  return n === 0;
}
export function stashAdd(stash, id, n) { stash[id] = (stash[id] || 0) + n; }
export function stashTake(stash, id, n) { if ((stash[id] || 0) < n) return false; stash[id] -= n; if (!stash[id]) delete stash[id]; return true; }
export function canAfford(stash, cost) { for (const k in cost) if ((stash[k] || 0) < cost[k]) return false; return true; }
export function pay(stash, cost) { for (const k in cost) stashTake(stash, k, cost[k]); }
export function bagValue(bag) { let v = 0; for (const s of bag) v += (ITEMS[s.id]?.v || 0) * s.n; return v; }
