lab(
  111,
  "Depth:6:1:24|Frame bytes:32:1:512",
  "Depth|Live bytes|Peak bytes",
  (e, n, b) =>
    R(2 * n, (i) => {
      let d = min(i + 1, 2 * n - i - 1);
      e(
        i < n ? "Call" : "Return",
        [d, d * b, min(n, i + 1) * b],
        R(d, (j) => "Frame " + j),
      );
    }),
);
lab(
  112,
  "Field widths:@1 8 1 4 2|Packing:Natural/Packed/Sort largest",
  "Size|Padding|Field offset",
  (e, s, p) => {
    let a = seq(s).map((x) => 2 ** min(3, F(L(max(1, x))))),
      n = 0,
      d = 0,
      m = 1;
    if (p === 2) a.sort((a, b) => b - a);
    for (let v of a) {
      let k = p === 1 ? 1 : v;
      m = max(m, k);
      let start = C(n / k) * k;
      n = start + v;
      d += v;
      let size = C(n / m) * m;
      e("Place " + v + " bytes", [size, size - d, start]);
    }
  },
  "Field widths rounded down to 1, 2, 4 or 8 bytes.",
);
for (let id of [113, 114])
  lab(
    id,
    "Placement:First fit/Best fit/Worst fit|Coalesce:Yes/No|Heap bytes:128:32:512|Allocate or free:@20 40 12 20 -2 -1 56 8",
    "Free bytes|Largest hole|Failures",
    (e, p, c, n, s) => {
      let a = [[0, n]],
        j = 0,
        f = 0;
      for (let v of (s.match(/-?\d+/g) || ["1"]).map(Number)) {
        if (v < 0) {
          for (let b of a) if (b[0] === -v) b[0] = 0;
          if (!c)
            for (let i = a.length - 1; i > 0; i--)
              if (!a[i][0] && !a[i - 1][0]) a[i - 1][1] += a.splice(i, 1)[0][1];
        } else {
          j++;
          let q = a.filter((b) => !b[0] && b[1] >= v);
          if (p) q.sort((x, y) => (x[1] - y[1]) * (p === 1 ? 1 : -1));
          let b = q[0];
          if (!b) f++;
          else
            a.splice(
              a.indexOf(b),
              1,
              [j, v],
              ...(b[1] > v ? [[0, b[1] - v]] : []),
            );
        }
        let h = a.filter((b) => !b[0]).map((b) => b[1]);
        e(
          v < 0 ? "Free allocation " + -v : "Allocate " + v,
          [sum(h), max(0, ...h), f],
          a.map(([i, v]) => (i ? "#" + i : "Free") + " · " + v),
        );
      }
    },
    "Negative entries free an allocation by its one-based request number.",
  );
lab(
  115,
  "Heap power:8:4:12|Requests:@9 18 7 33 48",
  "Reserved|Waste|Free blocks",
  (e, b, s) => {
    let a = [2 ** b],
      r = 0,
      w = 0;
    for (let v of seq(s)) {
      let size = 2 ** C(L(max(1, v))),
        j = a.sort((x, y) => x - y).findIndex((x) => x >= size);
      if (j >= 0) {
        let h = a.splice(j, 1)[0];
        while (h > size) a.push((h /= 2));
        r += size;
        w += size - v;
      }
      e((j < 0 ? "Cannot fit " : "Allocate ") + v, [r, w, a.length], a);
    }
  },
);
sweep(
  116,
  "Objects:24:1:80|Object bytes:56:1:256|Slab bytes:512:256:4096",
  "Slabs|Unused bytes",
  (i, b, s) => {
    let n = C(i / F(s / b));
    return [[n, n * s - i * b]];
  },
);
lab(
  117,
  "Group size:4:1:10|Allocation bytes:@12 15 20 7 18 35 19 9 4",
  "Live bytes|Peak|Resets",
  (e, n, s) => {
    let l = 0,
      h = 0;
    seq(s).forEach((b, i) => {
      if (i % n === 0) l = 0;
      l += b;
      h = max(h, l);
      e("Reserve " + b, [l, h, F(i / n)]);
    });
  },
);
for (let id of [118, 119])
  lab(
    id,
    "Objects:8:2:24|Links:Cycle/Chain|Collector:Reference counts/Mark sweep/Copying",
    "Reachable|Retained|Scanned",
    (e, n, p, c) => {
      R(n, (i) => e("Link object " + i, [i + 1, i + 1, 0]));
      e("Drop external root", [0, n, 0]);
      e("Collect unreachable objects", [
        0,
        c || p ? 0 : n,
        c === 1 ? n : c ? 0 : p ? n : 1,
      ]);
    },
  );
lab(
  120,
  "Survival %:50:1:100|Promote after:3:1:8|New objects:32:1:100",
  "Young|Old|Scanned",
  (e, s, t, n) => {
    let a = [],
      o = 0;
    R(16, (i) => {
      a.unshift(n);
      let w = sum(a);
      a = a.map((x) => F((x * s) / 100));
      if (a.length >= t) o += a.pop();
      e("Minor collection " + i, [sum(a), o, w], a);
    });
  },
);
