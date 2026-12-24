lab(
  171,
  "Keys per leaf:4:2:10|Insertions:@9 1 3 4 8 6 2 5 7 10 11 13",
  "Leaves|Splits|Root keys",
  (e, n, s) => {
    let a = [[]];
    for (let v of seq(s)) {
      let j = a.findIndex((x) => x.at(-1) >= v);
      if (j < 0) j = a.length - 1;
      let t = a[j];
      t.push(v);
      t.sort((a, b) => a - b);
      if (t.length > n) a.splice(j + 1, 0, t.splice(C(t.length / 2)));
      e(
        "Insert " + v,
        [a.length, a.length - 1, a.length - 1],
        a.map((x) => x.join(" ")),
      );
    }
  },
  "Two-level B+ model with unbounded root and linked leaf splits.",
);
lab(172, "Buckets:5:1:16" + refs, "Chain length|Collisions", (e, n, s) => {
  let a = R(n, () => []),
    c = 0;
  for (let v of seq(s)) {
    let q = a[v % n];
    if (q.length) c++;
    q.push(v);
    e(
      "Key " + v + " hashes to " + (v % n),
      [q.length, c],
      a.map((t) => t.join(" ") || "–"),
    );
  }
});
sweep(
  173,
  "Left pages:48:1:100|Right pages:24:1:100|Memory pages:8:3:32",
  "Block nested I/O|Hash I/O|Merge I/O",
  (i, n, b) => [
    [i + C(i / (b - 2)) * n, min(i, n) <= b - 2 ? i + n : 3 * (i + n), i + n],
  ],
  "Sorted merge inputs. Hash assumes at most one partition pass. Output writes excluded.",
);
sweep(
  174,
  "Selectivity %:35:1:100|Table pages:100:4:1000|Rows per page:8:1:50",
  "Scan reads|Index reads",
  (i, n, b) => {
    let a = 3 + C((i * n * b) / 100);
    return [[n, a], [a < n ? "Index" : "Scan"]];
  },
  "Unclustered index with three-level descent, one uncached heap read per match.",
);
lab(
  175,
  "Buffers:3:1:12|Rule:LRU/Clock" + refs,
  "Reads|Hit rate %",
  (e, k, p, s) =>
    pages(seq(s), k, p + 1, (v, i, h, f, q) =>
      e("Page " + v, [f, pct(i + 1 - f, i + 1)], q),
    ),
);
lab(
  176,
  "Isolation:Read committed/Repeatable read/Read uncommitted|Original:10:0:100|Update:25:1:100",
  "Read value|Changed",
  (e, p, a, b) => {
    [a, p === 2 ? b : a, p === 1 ? a : b].forEach((x, i) =>
      e(["Begin T1", "T2 writes", "T2 commits"][i], [x, +(a !== x)]),
    );
  },
);
lab(
  177,
  "Lock order:Opposite/Same|Lock duration:4:1:12",
  "Locks|Blocked|Aborts",
  (e, p, n) => {
    e("T1 locks A", [1, 0, 0]);
    e(p ? "T2 waits on A" : "T2 locks B", [p ? 1 : 2, p, 0]);
    e(p ? "T1 acquires B" : "Cycle detected", [2, p ? 1 : 2, 0]);
    e("Release at tick " + n, [0, 0, 1 - p]);
  },
);
lab(
  178,
  "Snapshot tick:3:1:12|Commit gap:2:1:6",
  "Latest version|Visible version|Retained",
  (e, n, d) =>
    R(18, (i) =>
      e(i === n ? "Snapshot starts" : "Tick " + i, [
        F(i / d),
        F(min(i, n) / d),
        1 + F(i / d) - F(min(i, n) / d),
      ]),
    ),
);
lab(
  179,
  "Crash phase:3:1:4|New value:42:2:100",
  "Data page|Durable commit|Recovered value",
  (e, n, v) =>
    R(n, (i) =>
      e(["Log update", "Flush WAL", "Durable commit", "Write page"][i], [
        i === 3 ? v : 1,
        +(i >= 2),
        i >= 2 ? v : 1,
      ]),
    ),
);
lab(
  180,
  "Memtable:4:1:12|Policy:Leveled/Tiered|Runs per merge:3:2:8",
  "Runs|Physical writes|Amplification",
  (e, n, p, k) => {
    let a = [],
      w = 0;
    R(64, (i) => {
      if ((i + 1) % n === 0) {
        a.push(n);
        w += n;
        if (a.length >= (p ? k : 2)) {
          w += sum(a);
          a = [sum(a)];
        }
      }
      e("Insert " + i, [a.length, w, w / (i + 1)], a);
    });
  },
  "Single-level sorted runs with full merges. Memtable flushes count as writes.",
);
