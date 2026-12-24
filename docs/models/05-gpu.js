lab(
  41,
  "Block width:8:1:32|Block height:4:1:12|Image side:15:2:40",
  "Threads|In bounds|Outside",
  (e, x, y, n) => {
    let k = 0;
    R(C(n / x) * C(n / y), (i) => {
      let a = (i % C(n / x)) * x,
        b = F(i / C(n / x)) * y;
      k += min(n - a, x) * min(n - b, y);
      let t = (i + 1) * x * y;
      e(
        "Block origin (" + a + ", " + b + ")",
        [t, k, t - k],
        ["X " + a + "…" + (a + x - 1), "Y " + b + "…" + (b + y - 1)],
      );
    });
  },
);
lab(
  42,
  "Block width:20:1:32|Block height:5:1:32",
  "Warp|Active lanes|Unused lanes",
  (e, x, y) =>
    R(C((x * y) / 32), (i) => {
      let a = min(32, x * y - 32 * i);
      e(
        "Warp " + i,
        [i, a, 32 - a],
        R(a, (j) => ((32 * i + j) % x) + "," + F((32 * i + j) / x)),
      );
    }),
);
lab(
  43,
  "Branch split:12:0:32|True cycles:3:1:12|False cycles:2:1:12",
  "Active lanes|Idle lanes|Efficiency %",
  (e, n, t, f) => {
    let w = 0,
      k = 0;
    for (let v of [true, false]) {
      let a = v ? n : 32 - n;
      if (a)
        R(v ? t : f, (i) => {
          w += a;
          k++;
          e(
            "Execute " + v + " path",
            [a, 32 - a, pct(w, 32 * k)],
            R(32, (l) => (l < n === v ? "L" + l : "–")),
          );
        });
    }
  },
);
for (let id of [44, 45])
  lab(
    id,
    id === 44
      ? "Word stride:2:1:32|Offset in words:0:0:31"
      : "Row pitch:32:1:64|Padding:0:0:8",
    id === 44
      ? "Sectors|Useful bytes|Efficiency %"
      : "Banks|Conflict degree|Words",
    (e, x, y, rng, gpu) => {
      let a = R(32, () => 0);
      R(32, (i) => {
        let word = id === 44 ? i * x + y : i * (x + y),
          idx = gpu ? gpu[i] : id === 44 ? W.sector(word, 8) : W.bank(word, 32);
        a[idx] = (a[idx] || 0) + 1;
        let used = a.filter(Boolean).length;
        e(
          "Lane " +
            i +
            " · word " +
            word +
            " · " +
            (id === 44 ? "sector " : "bank ") +
            idx,
          id === 44
            ? [used, 4 * (i + 1), pct(i + 1, 8 * used)]
            : [used, max(...a), i + 1],
          a.map((n, j) => (n ? j + " × " + n : "")).filter(Boolean),
        );
      });
    },
    "32 lanes, 4-byte words, 32-byte sectors and 32 banks. Each lane requests a distinct word.",
  );
lab(
  46,
  "Warps per block:8:1:32|Registers per thread:32:1:128|Shared KiB:16:1:96",
  "Resident blocks|Resident warps|Occupancy %",
  (e, w, r, s) => {
    let n = 32;
    [F(64 / w), F(65536 / (32 * w * r)), F(96 / s)].forEach((k, i) => {
      n = min(n, k);
      e(
        "Apply " + ["warp", "register", "shared memory"][i] + " limit",
        [n, n * w, pct(n * w, 64)],
        ["Block cap " + k],
      );
    });
  },
  "SM budget of 64 warps, 32 blocks, 65,536 registers and 96 KiB. Ignores allocation granularity.",
);
lab(
  47,
  "Values:@1 2 3 4 5 6 7 8|Pairing:Adjacent/Halves",
  "Remaining|Adds|Partial max",
  (e, s, p) => {
    let a = seq(s),
      n = a.length;
    do {
      let h = C(a.length / 2);
      a = R(h, (i) => W.add(a[p ? i : 2 * i], a[p ? i + h : i * 2 + 1] || 0));
      e("Combine partial sums", [a.length, n - a.length, max(...a)], a);
    } while (a.length > 1);
  },
);
sweep(
  48,
  "Tile width:16:1:32|Matrix side:128:8:512",
  "Global bytes|Shared bytes|Blocks",
  (t, n) => [
    [8 * n * n * C(n / t), 8 * t * t, C(n / t) ** 2],
    ["Tile " + t + " × " + t],
  ],
  "Two FP32 input tiles. Counts valid reads only, with no cross-block cache reuse.",
);
lab(
  49,
  "Warps:4:1:16|Memory delay:6:1:24",
  "Issued|Stalls|Utilization %",
  (e, n, d) => {
    let a = R(n, () => 0),
      s = 0;
    R(48, (t) => {
      let j = a.findIndex((x) => x <= t);
      if (j < 0) s++;
      else a[j] = t + d;
      e(
        j < 0 ? "No warp ready" : "Warp " + j + " issues",
        [t + 1 - s, s, pct(t + 1 - s, t + 1)],
        a.map((x) => max(0, x - t)),
      );
    });
  },
);
lab(
  50,
  "Chunks:6:1:16|Streams:2:1:8|Copy ticks:3:1:12|Kernel ticks:5:1:16",
  "Input end|Kernel end|Output end",
  (e, n, s, c, k) => {
    let a = 0,
      b = 0,
      d = 0,
      q = R(s, () => 0);
    R(n, (i) => {
      a = max(a, q[i % s]) + c;
      b = max(a, b) + k;
      d = max(d, b) + c;
      q[i % s] = d;
      e("Chunk " + i + " on stream " + (i % s), [a, b, d], q);
    });
  },
  "One independent engine per direction and one compute engine.",
);
