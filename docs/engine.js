const labs = {},
  R = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i)),
  { max, min, ceil: C, floor: F, round, abs, log2: L, pow } = Math,
  sum = (a) => a.reduce((x, y) => x + y, 0),
  avg = (a) => sum(a) / max(a.length, 1),
  clamp = (x, l, h) => max(l, min(h, x)),
  bin = (x, n = 8) => (x >>> 0).toString(2).padStart(n, "0").slice(-n),
  pct = (x, y) => (100 * x) / max(1, y),
  uniq = (a) => new Set(a).size,
  nums = (s) =>
    (String(s).match(/\d+/g) || []).slice(0, 64).map((v) => min(999, +v)),
  seq = (s) => (nums(s).length ? nums(s) : [0]),
  repeat = (a, n) => R(n, (i) => a[i % a.length]),
  fmt = (x) => Math.round(x * 100) / 100;
let W = {
  sector: (a, b) => F(a / b),
  bank: (a, b) => a % b,
  pop: (a) => bin(a, 32).split("1").length - 1,
  add: (a, b) => a + b,
  mul: Math.imul,
};
function lab(id, s, m, fn, note = "") {
  let inputs = s
    .split("|")
    .filter(Boolean)
    .map((part) => {
      let [name, d, l, h, step] = part.split(":");
      if (d.includes("/")) return { name, opts: d.split("/"), v: 0 };
      if (d.startsWith("@")) return { name, v: d.slice(1), text: true };
      return { name, v: +d, l: +l, h: +h, step: +step || 1 };
    });
  if (labs[id]) throw Error("Duplicate " + id);
  labs[id] = { inputs, metrics: m.split("|"), fn, note };
}
function run(id, values, accelerated) {
  let frames = [],
    seed = 12345;
  function emit(text, m, state = [], lanes = null) {
    if (frames.length >= 3000) throw Error("Trace too large");
    if (
      m.length !== labs[id].metrics.length ||
      m.some((x) => !Number.isFinite(x))
    )
      throw Error("Invalid metric in " + id + " " + text + " " + m);
    frames.push({
      text,
      m: m.map(fmt),
      state: [...state].map(String),
      lanes: lanes && lanes.slice(),
    });
  }
  const rng = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  labs[id].fn(emit, ...values, rng, accelerated);
  if (!frames.length) throw Error("Empty trace " + id);
  return frames;
}
// Parameter sweeps compute one independent scenario per frame.
function sweep(id, s, m, fn, note = "") {
  lab(
    id,
    s,
    m,
    (e, x, ...args) => {
      for (let i = 1; i <= x; i++) {
        let [metrics, state = [], msg] = fn(i, ...args);
        e(msg || s.split(":")[0] + " = " + i, metrics, state);
      }
    },
    "Sweep the first input from 1 to its selected maximum. " + note,
  );
}
const refs = "|References:@1 2 3 4 1 2 5 1 2 3 4 5",
  policy = "|Policy:FIFO/LRU/Clock/Optimal";
function pages(a, k, p, visit) {
  if (W.replacement) return nativePages(a, k, p, visit);
  let q = [],
    recent = [],
    bits = [],
    hand = 0,
    f = 0;
  a.forEach((v, i) => {
    let j = q.indexOf(v),
      hit = j >= 0,
      old;
    if (!hit) {
      f++;
      j = q.length;
      if (j === k) {
        if (p === 2) {
          while (bits[hand]) {
            bits[hand] = 0;
            hand = (hand + 1) % k;
          }
          j = hand;
          hand = (hand + 1) % k;
        } else if (p === 3) {
          let next = q.map((x) => {
            let n = a.indexOf(x, i + 1);
            return n < 0 ? Infinity : n;
          });
          j = next.indexOf(max(...next));
        } else j = recent.indexOf(min(...recent));
      }
      old = q[j];
      q[j] = v;
    }
    if (!hit || p === 1) recent[j] = i;
    bits[j] = 1;
    visit(v, i, hit, f, q, old);
  });
}
