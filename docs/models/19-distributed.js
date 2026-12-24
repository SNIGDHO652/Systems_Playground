sweep(
  181,
  "Seconds:24:1:80|Drift ppm:50:1:500|Sync period:10:1:50",
  "Local skew µs|Pair skew µs",
  (i, d, p) => [[(i % p) * d, 2 * (i % p) * d]],
);
for (let id of [182, 183])
  lab(
    id,
    "Message delay:3:1:10|Local events:5:1:10",
    "A time|B time|Messages received",
    (e, d, n) => {
      let a = 0,
        b = 0,
        c = 0;
      R(n + d, (i) => {
        if (i < n) a++;
        b++;
        if (i >= d) {
          c++;
          if (id === 182) b = max(b, i - d + 2);
        }
        e(
          i >= d ? "B receives event " + c : "A sends event " + a,
          [a, b, c],
          id === 182
            ? ["A " + a, "B " + b]
            : ["A [" + a + ",0]", "B [" + c + "," + b + "]"],
        );
      });
    },
    "A sends one message per tick to B. B increments once per tick, on receipt if a message arrives.",
  );
lab(
  184,
  "Nodes:4:2:12|Virtual nodes:8:1:64",
  "Nodes|Keys moved %|Peak keys",
  (e, n, v, r) => {
    let a = [],
      last = [];
    R(n + 1, (i) => {
      R(v, () => a.push([r(), i]));
      a.sort((a, b) => a[0] - b[0]);
      let b = R(i + 1, () => 0),
        k = R(256, (j) => (a.find((x) => x[0] >= j / 256) || a[0])[1]);
      k.forEach((j) => b[j]++);
      e(
        "Add node " + i,
        [i + 1, pct(k.filter((x, j) => x !== last[j]).length, 256), max(...b)],
        b,
      );
      last = k;
    });
  },
);
lab(
  185,
  "Replication lag:3:0:10|Write interval:2:1:8",
  "Leader|Follower|Stale reads",
  (e, n, d) => {
    let c = 0;
    R(24, (i) => {
      let a = F(i / d) + 1,
        b = max(0, F((i - n) / d) + 1);
      if (a !== b) c++;
      e("Follower read", [a, b, c]);
    });
  },
);
sweep(
  186,
  "Replicas:7:1:12|Read quorum:3:1:12|Write quorum:3:1:12",
  "Both feasible|Min overlap|Unavailable tolerated",
  (i, r, w) => [
    [
      +(i >= max(r, w)),
      i < max(r, w) ? 0 : max(0, r + w - i),
      max(0, i - max(r, w)),
    ],
  ],
  "Fixed replica set. Intersection alone does not guarantee linearizability.",
);
lab(
  187,
  "Nodes:5:3:12|Timeout range:8:1:24|Isolated:1:0:6",
  "Term|Most votes|Majority",
  (e, n, t, k, r) => {
    let a = max(1, n - k),
      m = F(n / 2) + 1;
    for (let i = 1; i <= 12; i++) {
      let q = R(a, () => F(r() * t)),
        v = q.filter((x) => x === min(...q)).length,
        b = C(a / v);
      e(
        b >= m ? "Leader elected" : "Election unresolved",
        [i, b, m],
        q.map((x) => "Timeout " + x),
      );
      if (b >= m) break;
    }
  },
  "Earliest candidates share reachable votes evenly. Stops after twelve terms.",
);
lab(
  188,
  "Replicas:5:3:12|Leader stops after ACKs:2:0:10",
  "Copies|Required|Committed",
  (e, n, k) =>
    R(min(k + 1, n), (i) =>
      e(
        i ? "Follower acknowledges" : "Leader appends",
        [i + 1, F(n / 2) + 1, +(i + 1 > n / 2)],
        R(n, (j) => (j <= i ? "Log +1" : "Old")),
      ),
    ),
  "One current-term entry. Leader counts its own copy.",
);
lab(
  189,
  "Participants:4:2:12|Coordinator:Healthy/Stops before decision|Recovery ticks:6:1:20",
  "Prepared|Committed|Blocked ticks",
  (e, n, p, d) => {
    R(n, (i) => e("Participant " + i + " prepares", [i + 1, 0, 0]));
    if (p) R(d, (i) => e("Waiting for decision", [n, 0, i + 1]));
    e("Commit all", [0, n, p * d]);
  },
);
lab(
  190,
  "A increments:4:1:12|B increments:7:1:12|Delivery:Once/Twice",
  "A count|B count|Difference",
  (e, a, b, p) => {
    e("Concurrent local increments", [a, b, abs(a - b)]);
    R(p + 1, (i) => e("B merges by component maximum", [a, a + b, b], [a, b]));
    e("A receives merged vector", [a + b, a + b, 0]);
  },
);
