lab(
  131,
  "Policy:FCFS/SSTF/SCAN/C-SCAN/LOOK|Initial cylinder:53:0:199|Queue:@98 183 37 122 14 124 65 67",
  "Cylinder|Seek distance",
  (e, p, x, s) => {
    let a = seq(s).map((v) => min(199, v)),
      t = 0;
    if (p > 1) {
      a.sort((a, b) => a - b);
      let left = a.filter((v) => v < x);
      a = [
        ...a.filter((v) => v >= x),
        ...(!left.length || p === 4 ? [] : p === 3 ? [199, 0] : [199]),
        ...(p === 3 ? left : left.reverse()),
      ];
    }
    while (a.length) {
      if (p === 1) a.sort((a, b) => abs(x - a) - abs(x - b));
      let v = a.shift();
      t += abs(v - x);
      x = v;
      e("Move to " + v, [x, t], a);
    }
  },
  "Sweep starts upward. Cylinders range from 0 to 199.",
);
lab(
  132,
  "Allocation:Contiguous/Linked/Indexed|File blocks:8:1:32",
  "Block address|Reads to find",
  (e, p, n) =>
    R(n, (i) =>
      e("Locate block " + i, [p ? (i * 7) % 37 : i, [1, i + 1, 2][p]]),
    ),
);
lab(
  133,
  "Hard links:3:1:8|Open handles:2:1:6",
  "Links|Handles|Inode retained",
  (e, n, h) => {
    while (n) e("Unlink name", [--n, h, 1]);
    while (h) e("Close handle", [0, --h, +!!h]);
  },
);
lab(
  134,
  "Read ahead:2:0:6" + refs,
  "Demand misses|Pages loaded",
  (e, n, s) => {
    let a = new Set(),
      b = 0;
    for (let v of seq(s)) {
      if (!a.has(v)) {
        b++;
        R(n + 1, (i) => a.add(v + i));
      }
      e("Read " + v, [b, a.size], [...a]);
    }
  },
  "No capacity eviction.",
);
lab(
  135,
  "Flush interval:5:1:16|Power cut tick:14:1:60",
  "Written|Persistent|At risk",
  (e, n, k) =>
    R(k, (i) =>
      e(i === k - 1 ? "Power lost" : "Append block", [
        i + 1,
        F((i + 1) / n) * n,
        (i + 1) % n,
      ]),
    ),
);
lab(
  136,
  "Crash after phase:3:1:4|Journal:On/Off",
  "Durable updates|Consistent",
  (e, n, p) => {
    R(n, (i) =>
      e(
        [
          "Begin update",
          "Write metadata",
          "Commit transaction",
          "Apply to home blocks",
        ][i],
        [p ? +(i >= 2) : +(i >= 1), +(!p || i !== 1)],
      ),
    );
    e(!p && n === 3 ? "Replay journal" : "Recover disk", [
      +(n >= 3),
      +(!p || n !== 2),
    ]);
  },
);
lab(
  137,
  "Layout:Stripe/Mirror pairs/Single parity|Disk pairs:3:2:8|Failed drives:1:0:3",
  "Usable disks|Failed|Recoverable",
  (e, p, n, k) =>
    R(k + 1, (i) =>
      e(i ? "Disk " + i + " fails" : "Array ready", [
        [2 * n, n, 2 * n - 1][p],
        i,
        +(i <= +!!p),
      ]),
    ),
  "Worst case for paired mirrors. Assumes adjacent failures.",
);
for (let id of [138, 139])
  lab(
    id,
    "Extra pages:4:1:16|Writes:@1 2 3 1 2 4 3 1 2 3 5 2 1 3 5 1",
    "Invalid|Copies|Write amplification",
    (e, n, s) => {
      let a = seq(s),
        k = uniq(a) + n,
        q = [],
        c = 0;
      a.forEach((v, i) => {
        if (q.length === k) {
          q = q.filter((x) => x !== -1);
          c += q.length;
        }
        let j = q.indexOf(v);
        if (j >= 0) q[j] = -1;
        q.push(v);
        e(
          "Map logical page " + v,
          [q.length - uniq(q.filter((x) => x >= 0)), c, (i + 1 + c) / (i + 1)],
          q.map((x) => (x < 0 ? "Stale" : x)),
        );
      });
    },
    "Whole-region compaction to a spare region when full.",
  );
sweep(
  140,
  "Queue depth:16:1:64|Device lanes:4:1:16|Service µs:80:1:500",
  "IOPS|Last completion µs",
  (i, n, t) => [[(1e6 * min(i, n)) / t, C(i / n) * t]],
);
