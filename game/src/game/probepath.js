// Where a collector's eye-stalk can physically get into a building.
// Nothing here is authored: each wall of an enterable building is swept with rays against the world's own colliders, and
// every gap a ray passes through (a doorway, a window, a hole in a ruin) becomes an opening with a point outside it, a
// point inside it and a point above the outside one to come down from. Swept once per building, then remembered.
const cache = new WeakMap();
const SIDES = [[0, 1], [0, -1], [1, 0], [-1, 0]], STEP = 0.4, PAST = 1.3; // PAST: how far beyond the wall face a gap must stay clear

export function openingsOf(W, ind) {
  let R = cache.get(ind); if (R) return R;
  R = { ops: [], peers: [] }; cache.set(ind, R);
  const B = ind.b, c = ind.c, s = ind.s, HX = (B ? B.hx : ind.hx + 0.3) + 1, HZ = (B ? B.hz : ind.hz + 0.3) + 1;
  for (const [nx, nz] of SIDES) {
    const half = nx ? HZ - 1 : HX - 1, start = nx ? HX : HZ, maxT = start;
    const wdx = -(nx * c + nz * s), wdz = -(-nx * s + nz * c); // the ray runs inward, against the wall's outward normal
    const cast = (u, y) => { const lx = nx * start + (nz ? u : 0), lz = nz * start + (nx ? u : 0); return W.raycast(ind.x + lx * c + lz * s, y, ind.z - lx * s + lz * c, wdx, 0, wdz, maxT); };
    const add = (u, f, y, door, w) => { // f: distance of the wall face from the building's centre line
      const P = (d) => { const lx = nx * d + (nz ? u : 0), lz = nz * d + (nx ? u : 0); return [ind.x + lx * c + lz * s, ind.z - lx * s + lz * c]; };
      const [x, z] = P(f), [ox, oz] = P(f + 1.5), [ix, iz] = P(f - 1.2), [ux, uz] = P(f + 2.8);
      return { x, z, nx: -wdx, nz: -wdz, ox, oz, ix, iz, ux, uz, y, door, w };
    };
    let run = null; const tws = [];
    const flush = () => {
      const r = run; run = null; if (!r || r.u1 - r.u0 < STEP - 0.01) return; // at least two neighbouring rays wide
      const u = (r.u0 + r.u1) / 2, y = r.door ? 1.3 : 1.7, need = r.tw + PAST;
      for (const du of [-0.25, 0.25]) for (const dy of [-0.3, 0.3]) if (cast(u + du, y + dy) < need) return; // room for the head, not just for a ray
      const o = add(u, start - r.tw, y, r.door, r.u1 - r.u0 + STEP);
      // and the far side of the gap has to be a room: wall to the left and to the right of it, not the open air past a corner
      const lx = -wdz, lz = wdx, L = half * 2 + 2; for (const sg of [1, -1]) if (W.raycast(o.ix, 2.75, o.iz, lx * sg, 0, lz * sg, L) >= L - 0.01 && W.raycast(o.ix, 0.3, o.iz, lx * sg, 0, lz * sg, L) >= L - 0.01) return;
      R.ops.push(o);
    };
    for (let u = -half; u <= half + 1e-6; u += STEP) {
      const hi = cast(u, 2.75), lo = cast(u, 0.3); // the lintel band and the skirting: between them they say where the wall stands
      const tw = hi < maxT - 0.01 ? hi : lo < maxT - 0.01 ? lo : -1; let open = false, door = false; // no wall at all on this line: it runs past the corner, not through a gap
      if (tw >= 0.3) { tws.push(tw); open = cast(u, 1.7) >= tw + PAST; if (open) door = lo >= tw + PAST && cast(u, 1.0) >= tw + PAST; }
      if (open && run && Math.abs(run.tw - tw) < 0.35 && run.door === door) run.u1 = u;
      else { flush(); if (open) run = { u0: u, u1: u, tw, door }; }
    }
    flush();
    // with no way in, somewhere to hang outside this wall and look
    if (tws.length) { tws.sort((a, b) => a - b); const p = add(0, start - tws[tws.length >> 1], 1.7, false, 0); R.peers.push(p); }
  }
  return R;
}

// The openings worth trying from where the machine's arm starts, best first: on a wall that faces it, near it, and near whoever it is after.
export function rankOpenings(W, ind, root, aim, rnd = Math.random) {
  const R = openingsOf(W, ind), out = [];
  for (const o of R.ops) {
    const fx = root.x - o.ox, fz = root.z - o.oz, d = Math.hypot(fx, fz) || 1; const facing = (fx * o.nx + fz * o.nz) / d;
    let cost = d + (facing < 0.1 ? 40 : (1 - facing) * 6) + rnd() * 5 + (o.door ? 0 : 1.5);
    if (aim) cost += Math.hypot(aim.x - o.ix, aim.z - o.iz) * 0.7;
    out.push({ o, cost });
  }
  out.sort((a, b) => a.cost - b.cost); return out.slice(0, 4).map((e) => e.o);
}

export function peersOf(W, ind, root) {
  const R = openingsOf(W, ind), src = R.ops.length ? R.ops : R.peers;
  return src.map((o) => ({ o, d: Math.hypot(root.x - o.ox, root.z - o.oz) })).sort((a, b) => a.d - b.d).slice(0, 2).map((e) => e.o);
}
