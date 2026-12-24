for (let id = 21; id <= 30; id++) {
  const s = [
    "Sets:4:1:16|Ways:2:1:8|Line bytes:16:1:128|Byte addresses:@0 4 16 64 128 64 0 96",
    "Lines:3:1:12|Policy:LRU/FIFO/Random" + refs,
    "Stride (words):3:1:16|Words per line:8:1:16",
    "Reuse distance:5:1:16|Lines:4:1:16",
    "Traversal:Row major/Column major|Matrix side:8:2:24|Cache lines:4:1:32",
    "Tile side:2:1:8|Matrix side:6:2:10|Lines:12:2:64",
    "Write policy:Back/Through|On miss:Allocate/Bypass|Lines:3:1:8" + refs,
    "Sets:3:1:12|Ways:1:1:4" + refs,
    "L1 lines:2:1:8|L2 extra lines:3:1:16" + refs,
    "Prefetch distance:1:0:8|Stride:1:1:6|Lines:4:1:16",
  ][id - 21];
  lab(
    id,
    s,
    id === 28
      ? "Cold|Conflict|Capacity"
      : id === 29
        ? "L1 hits|L2 hits|Mean cycles"
        : "Misses|Hit rate %|" +
          ({ 23: "Useful %", 27: "Write bytes", 30: "Useful prefetches" }[id] ||
            "Line fills"),
    (e, ...p) => {
      let rng = p[labs[id].inputs.length],
        [x, y, z, d] = p,
        a = [],
        sets = 1,
        k = 4,
        line = 1;
      switch (id) {
        case 21:
          sets = x;
          k = y;
          line = z;
          a = seq(d);
          break;
        case 22:
          k = x;
          a = seq(z);
          break;
        case 23:
          line = y;
          a = R(48, (i) => i * x);
          break;
        case 24:
          k = y;
          a = repeat(R(x + 1), 48);
          break;
        case 25:
          sets = z;
          k = 1;
          line = 4;
          a = R(y * y, (i) => (x ? (i % y) * y + F(i / y) : i));
          break;
        case 26:
          k = z;
          line = 4;
          for (let I = 0; I < y; I += x)
            for (let J = 0; J < y; J += x)
              for (let K = 0; K < y; K += x)
                for (let i = I; i < min(I + x, y); i++)
                  for (let j = J; j < min(J + x, y); j++)
                    for (let h = K; h < min(K + x, y); h++)
                      a.push(
                        i * y + h,
                        y * y + h * y + j,
                        2 * y * y + i * y + j,
                      );
          break;
        case 27:
          k = z;
          a = seq(d);
          break;
        case 28:
          sets = x;
          k = y;
          a = seq(z);
          break;
        case 29:
          k = x;
          a = seq(z);
          break;
        case 30:
          k = z;
          a = R(48, (i) => i * y);
      }
      let q = R(sets, () => []),
        shadow = [],
        seen = new Set(),
        miss = 0,
        cold = 0,
        conf = 0,
        bytes = 0,
        pref = new Set(),
        use = 0,
        fills = 0,
        second = 0;
      a.forEach((v, i) => {
        let b = W.sector(v, line),
          j = W.bank(b, sets),
          t = q[j],
          h = t.includes(b),
          sh = shadow.includes(b);
        if (!h) {
          miss++;
          if (!seen.has(b)) cold++;
          else if (sh) conf++;
          if (sh) second++;
        }
        if (pref.delete(b) && h) use++;
        if (id === 27 && (x || (!h && y))) bytes += 4;
        seen.add(b);
        shadow = [b, ...shadow.filter((o) => o !== b)].slice(
          0,
          id === 29 ? x + y : k * sets,
        );
        function insert(b) {
          let n = t.indexOf(b);
          if (n >= 0) {
            if (id === 22 && y) return;
            t.splice(n, 1);
          } else {
            fills++;
            if (t.length === k) {
              let ev = t.splice(
                id === 22 && y === 2 ? F(rng() * k) : k - 1,
                1,
              )[0];
              pref.delete(ev);
              if (id === 27 && !x) bytes += 4;
            }
          }
          t.unshift(b);
        }
        if (!(id === 27 && !h && y)) insert(b);
        if (id === 30 && x && !t.includes(b + x)) {
          insert(b + x);
          pref.add(b + x);
        }
        let hits = i + 1 - miss;
        e(
          (id === 27 ? "Write " : "Access ") +
            v +
            " · block " +
            b +
            " · " +
            (h ? "hit" : id === 29 && sh ? "L2 hit" : "miss"),
          id === 28
            ? [cold, conf, miss - cold - conf]
            : id === 29
              ? [
                  hits,
                  second,
                  (hits + 8 * second + 90 * (miss - second)) / (i + 1),
                ]
              : [
                  miss,
                  pct(hits, i + 1),
                  id === 23
                    ? pct(i + 1, miss * line)
                    : id === 27
                      ? bytes
                      : id === 30
                        ? use
                        : fills,
                ],
          q.map((a, j) => "Set " + j + "  [ " + a.join("  ") + " ]"),
        );
      });
    },
    [
      "Byte addressing. Most recent block first.",
      "Fully associative.",
      "Each word accessed once.",
      "Circular sequential trace.",
      "Cold direct-mapped cache. Four words per line, row-major array.",
      "Three reads per multiply-add, four words per line.",
      "All accesses write 4 bytes. Counts evictions, excluding final flush.",
      "Compared against a fully associative LRU shadow.",
      "Inclusive LRU, 1 / 8 / 90 cycles for L1 / L2 / RAM.",
      "Prefetch on every reference.",
    ][id - 21],
  );
}
