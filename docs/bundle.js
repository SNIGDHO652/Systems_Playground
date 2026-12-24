for (let id = 1; id <= 10; id++) {
  const settings = [
    "",
    "Time quantum:2:1:8|Switch cost:0:0:4",
    "Switch cost:0:0:4",
    "Estimate error %:0:0:100",
    "Switch cost:0:0:4",
    "Aging interval (0 off):4:0:12",
    "Boost interval:10:2:25",
    "Random seed:8:1:100",
    "Weight scale for P1:2:1:8",
    "Balancing:Steal work/Fixed queues",
    "I/O duration:3:1:8",
  ];
  lab(
    id,
    settings[id] +
      "|CPU bursts:@7, 5, 4, 3, 5|Arrival times:@0, 1, 2, 3, 4" +
      ([5, 7, 8].includes(id)
        ? "|" + (id === 5 ? "Priorities" : "Weights") + ":@3, 1, 4, 2, 5"
        : ""),
    "Elapsed time|Avg. wait|Avg. response|Avg. turnaround|CPU use %",
    (e, ...p) => {
      let a = p.shift(),
        cost = id === 1 ? p.shift() : [2, 4].includes(id) ? a : 0,
        b = seq(p.shift())
          .slice(0, 8)
          .map((x) => clamp(x, 1, 30)),
        arr = seq(p.shift()),
        w = [5, 7, 8].includes(id) ? seq(p.shift()) : [],
        rng = p.shift(),
        seed = a;
      if (W.schedule) return nativeSchedule(e, id, a, cost, b, arr, w);
      let jobs = b.map((v, i) => ({
        i,
        n: "P" + (i + 1),
        b: v,
        left: v,
        at: min(60, arr[i] || 0),
        weight: max(1, w[i] || 1) * (id === 8 && !i ? a : 1),
        wait: 0,
        slice: 0,
        q: 0,
        vr: 0,
        unblock: 0,
        core: i < 2 ? 0 : 1,
        estimate: v * (1 + ((rng() * 2 - 1) * a) / 100),
      }));
      let t = 0,
        ready = [],
        last = null,
        busy = 0,
        cores = id === 9 ? 2 : 1;
      function update() {
        for (let j of jobs)
          if (j.at === t || (j.unblock === t && t > 0)) {
            ready.push(j);
            j.unblock = 0;
          }
      }
      function tick(active, msg) {
        for (let j of ready) if (!active.includes(j)) j.wait++;
        t++;
        let done = jobs.filter((j) => !j.left),
          started = jobs.filter((j) => j.start != null);
        e(
          msg,
          [
            t,
            avg(jobs.map((j) => j.wait)),
            avg(started.map((j) => j.start - j.at)),
            avg(done.map((j) => j.end - j.at)),
            pct(busy, t * cores),
          ],
          jobs.map((j) =>
            [
              j.n,
              j.at,
              j.b,
              j.left,
              j.wait,
              j.start ?? "–",
              j.end ?? "–",
              !j.left
                ? "Done"
                : active.includes(j)
                  ? "Running"
                  : j.at >= t
                    ? "New"
                    : j.unblock > t
                      ? "I/O"
                      : "Ready",
              j.q,
            ].join("|"),
          ),
          active.map((j) => j.i),
        );
      }
      update();
      while (jobs.some((j) => j.left)) {
        if (!ready.length) {
          tick([], "CPU idle while waiting for work");
          update();
          last = null;
          continue;
        }
        if (id === 6 && t % a === 0)
          ready.forEach((j) => {
            j.q = 0;
            j.slice = 0;
          });
        let score = (j) =>
          id === 3
            ? j.estimate
            : id === 4
              ? j.left
              : id === 5
                ? j.weight - (a ? F(j.wait / a) : 0)
                : id === 6
                  ? j.q
                  : id === 8
                    ? j.vr
                    : 0;
        ready.sort((x, y) => score(x) - score(y));
        if (id === 7) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          let r = (seed / 4294967296) * sum(ready.map((j) => j.weight));
          ready.unshift(
            ...ready.splice(
              ready.findIndex((j) => (r -= j.weight) < 0),
              1,
            ),
          );
        }
        let active = [ready[0]];
        if (id === 9) {
          let second =
            ready.find((j) => j.core !== ready[0].core) || (!a && ready[1]);
          if (second) active.push(second);
        }
        if (last && last !== active[0])
          for (let k = 0; k < cost; k++) {
            tick([], "Switch from " + last.n + " to " + active[0].n);
            update();
          }
        for (let j of active) {
          j.start ??= t;
          j.left--;
          j.slice++;
          j.vr += 1 / j.weight;
          busy++;
          if (!j.left) j.end = t + 1;
          if (j.left && id === 10 && j.slice === 2) {
            j.unblock = t + 1 + a;
            j.slice = 0;
          }
          if (!j.left || j.unblock) ready.splice(ready.indexOf(j), 1);
        }
        let j = active[0],
          rotate =
            j.left &&
            ((id === 1 && j.slice >= a) || (id === 6 && j.slice >= 2 ** j.q));
        if (rotate) {
          ready.shift();
          j.slice = 0;
          if (id === 6) j.q = min(2, j.q + 1);
        }
        tick(
          active,
          active
            .map(
              (x) =>
                x.n +
                (x.left
                  ? rotate
                    ? " used its time slice"
                    : x.unblock
                      ? " starts I/O"
                      : " runs for one tick"
                  : " finishes"),
            )
            .join(" · "),
        );
        update();
        if (rotate) ready.push(j);
        last = j;
      }
    },
    "Up to eight jobs, one CPU burst each (1–30 ticks). Missing arrivals default to zero, capped at 60. Wait averages include all jobs, response includes started jobs and turnaround includes completed jobs. " +
      [
        "",
        "New arrivals join before a preempted job.",
        "Jobs keep the CPU until completion.",
        "Estimates are sampled once per job.",
        "Dispatch is locked during a switch.",
        "Lower values have priority. Waiting improves priority.",
        "Three queues use slices of 1, 2 and 4 ticks.",
        "Tickets determine the chance of running each tick.",
        "The smallest virtual runtime wins.",
        "Two cores. P1 and P2 start on core 0.",
        "Each task blocks after two CPU ticks.",
      ][id],
  );
}

lab(
  11,
  "Virtual address:13241:0:65535|Page bits:10:6:14|Frame:7:0:63",
  "Virtual page|Offset|Physical address",
  (e, a, b, f) => {
    let v = a >> b,
      o = a % 2 ** b;
    e("Split virtual address", [v, o, 0], [bin(v, 16 - b), bin(o, b)]);
    e("Look up page " + v, [v, o, 0], ["Frame " + f]);
    e(
      "Append the unchanged offset",
      [v, o, f * 2 ** b + o],
      [bin(f, 6), bin(o, b)],
    );
  },
);
lab(
  12,
  "Pages:16:1:64|Page stride:32:1:128",
  "Mapped pages|Leaf tables|Table bytes",
  (e, n, s) => {
    let a = new Set();
    R(n, (i) => {
      a.add(F((i * s) / 128));
      e("Map page " + i * s, [i + 1, a.size, 1024 * (1 + a.size)], [...a]);
    });
  },
  "Two levels, 128 entries per table and 8 bytes per entry.",
);
for (let id of [13, 14, 15, 16, 17, 19]) {
  let s = {
    13: "TLB entries:4:1:16|Stride in words:192:1:2048",
    14: "Frames:3:1:12" + policy + refs,
    15: "Smaller frame count:3:1:10" + refs,
    16: "Frames:4:1:12|Fault cost (µs):80:1:1000" + refs,
    17: "Frames:6:1:24|Processes:3:1:8|Pages per task:3:1:8",
    19: "Page size (KiB):4:1:2048|Allocation (KiB):813:1:8192|TLB entries:16:1:128",
  }[id];
  lab(
    id,
    s,
    id === 15
      ? "FIFO faults|Extra-frame faults|Difference"
      : id === 19
        ? "Pages|Wasted KiB|TLB reach KiB"
        : "Misses|Hit rate %|" +
          (id === 16 ? "Mean µs" : id === 17 ? "Faults per 1k" : "Hits"),
    (e, k, b, c) => {
      if (id === 19) {
        for (let i = 1; i <= 16; i++) {
          let a = C((i * b) / 16);
          e(
            "Allocate " + a + " KiB",
            [C(a / k), C(a / k) * k - a, k * c],
            ["Page size " + k, "Tail " + (a % k)],
          );
        }
        return;
      }
      let a =
          id === 13
            ? R(48, (i) => F(((i * b) % 8192) / 256))
            : id === 17
              ? R(80, (i) => i % (b * c))
              : seq(id === 15 ? b : c),
        other = [];
      if (id === 15)
        pages(a, k + 1, 0, (v, i, h, f, q) => other.push([f, q.slice()]));
      pages(a, k, id === 14 ? b : id === 15 ? 0 : 1, (v, i, h, f, q, old) =>
        e(
          (id === 13 ? "VPN " : "Page ") +
            v +
            (h ? " hit" : " miss") +
            (old != null ? " · evict " + old : ""),
          id === 15
            ? [f, other[i][0], other[i][0] - f]
            : [
                f,
                pct(i + 1 - f, i + 1),
                id === 16
                  ? 0.1 + (b * f) / (i + 1)
                  : id === 17
                    ? (1000 * f) / (i + 1)
                    : i + 1 - f,
              ],
          id === 15 ? ["A " + q.join(" "), "B " + other[i][1].join(" ")] : q,
        ),
      );
    },
    id === 13
      ? "256 words per page in a circular 8192-word region."
      : id === 16
        ? "Each access costs 0.1 µs plus the fault penalty on a miss."
        : "",
  );
}
lab(
  18,
  "Children:3:1:8|Writes per child:3:1:8",
  "Copies|Frames|Shared originals",
  (e, n, w) => {
    let a = R(8, () => n + 1);
    R(n * w, (i) => {
      let j = i % w;
      a[j]--;
      e(
        "Child " + (1 + F(i / w)) + " writes page " + j,
        [i + 1, 9 + i, a.filter((v) => v > 1).length],
        a.map((x, j) => "P" + j + " × " + x),
      );
    });
  },
);
lab(
  20,
  "Cores:6:2:32|IPI latency:4:1:20|Dispatch:Parallel/Serial",
  "Pending|Acknowledged|Elapsed ticks",
  (e, n, d, p) =>
    R(n - 1, (i) =>
      e(
        "Core " + (i + 1) + " invalidates translation",
        [n - 2 - i, i + 1, d * (p ? i + 1 : 1)],
        R(n, (j) => (j <= i + 1 ? "Invalid" : "Cached")),
      ),
    ),
);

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

lab(
  31,
  "Interleaving:Both load first/Serial|Initial counter:0:0:50",
  "Counter|Thread A|Thread B",
  (e, s, x) => {
    let r = [0, 0];
    for (let i of s ? [0, 1, 2, 3, 4, 5] : [0, 3, 1, 4, 2, 5]) {
      let j = F(i / 3),
        a = i % 3;
      if (!a) r[j] = x;
      else if (a === 1) r[j]++;
      else x = r[j];
      e(
        "Thread " + "AB"[j] + " · " + ["load", "increment", "store"][a],
        [x, ...r],
        ["Shared " + x, "A " + r[0], "B " + r[1]],
      );
    }
  },
);
for (let id of [32, 40])
  lab(
    id,
    "Threads:6:2:16|Hold ticks:3:1:10|Wait:Spin/Sleep|Wake ticks:1:0:8",
    "Wait|Mean wait|Busy wait",
    (e, n, h, p, w) => {
      let total = 0;
      R(n, (i) => {
        let t = i * (h + p * w);
        total += t;
        e(
          "Thread " + i + " owns mutex",
          [t, total / (i + 1), p ? 0 : total],
          R(n, (j) =>
            j < i ? "Done" : i === j ? "Owner" : p ? "Sleep" : "Spin",
          ),
        );
      });
    },
    "All threads request the mutex at tick zero.",
  );
lab(
  33,
  "Production:3:1:6|Consumption:2:1:6|Capacity:8:1:20",
  "Buffered|Blocked items|Consumed",
  (e, p, c, k) => {
    let q = 0,
      b = 0,
      d = 0;
    R(18, (i) => {
      q += p;
      b += max(0, q - k);
      q = min(k, q);
      let r = min(q, c);
      q -= r;
      d += r;
      e(
        "Consume " + r + " items",
        [q, b, d],
        R(k, (j) => (j < q ? "Full" : "Free")),
      );
    });
  },
);
lab(
  34,
  "Guard:If/While|Early wakeups:3:1:8",
  "Signals|Invalid reads|Consumed",
  (e, w, n) =>
    R(n + 1, (i) =>
      e(
        i === n
          ? "Producer signals"
          : w
            ? "Check again and sleep"
            : "Read an empty queue",
        [+(i === n), w ? 0 : min(i + 1, n), +(i === n)],
      ),
    ),
);
lab(
  35,
  "Preference:Readers/Writers/FIFO|Readers:8:2:15|Read ticks:4:2:8",
  "Reading|Writer wait|Writing",
  (e, p, n, d) => {
    let w = p ? d : n + d - 1;
    R(n + d + 4, (t) => {
      let active = R(n, (j) => (j === 0 || !p ? j : max(w + 2, j))).filter(
        (v) => v <= t && v + d > t,
      ).length;
      e(t >= w && t < w + 2 ? "Writer holds lock" : "Readers scheduled", [
        active,
        max(0, min(t, w) - 1),
        +(t >= w && t < w + 2),
      ]);
    });
  },
  "Writer queues just before the second reader. Writes take two ticks.",
);
for (let id of [36, 37])
  lab(
    id,
    "Participants:5:2:12|Order:Circular/Global order",
    "Locks held|Waiting|Completed",
    (e, n, p) => {
      let A = R(n, () => -1),
        done = 0;
      for (let i = 0; i < n; i++) {
        let j = p && i === n - 1 ? 0 : i;
        if (A[j] === -1) A[j] = i;
        e(
          "T" + i + " requests lock " + j,
          [min(i + 1, p ? n - 1 : n), +(p && i === n - 1), 0],
          A.map((v) => (v < 0 ? "Free" : "T" + v)),
        );
      }
      if (!p)
        e(
          "Each owner waits for its neighbor. Cycle detected.",
          [n, n, 0],
          R(n, (i) => "T" + i + " waits on T" + ((i + 1) % n)),
        );
      else
        for (let i = n - 2; i >= -1; i--) {
          if (i >= 0) A[i] = -1;
          done++;
          e(
            "T" + (i < 0 ? n - 1 : i) + " completes and releases both locks",
            [max(0, i), n - done, done],
            A.map((v) => (v < 0 ? "Free" : "T" + v)),
          );
        }
    },
  );
lab(
  38,
  "Available:2:0:12|Allocated:@1 3 2|Maximum:@4 5 6",
  "Available|Finished|Unresolved",
  (e, v, a, b) => {
    a = seq(a);
    b = seq(b);
    let q = a.map((x, i) => max(0, (b[i] || 0) - x)),
      done = 0;
    while (done < a.length) {
      let i = q.findIndex((x) => x >= 0 && x <= v);
      if (i < 0) {
        e("No safe completion sequence", [v, done, a.length - done], q);
        break;
      }
      v += a[i];
      done++;
      q[i] = -1;
      e(
        "P" + i + " can finish",
        [v, done, a.length - done],
        q.map((x) => (x < 0 ? "Done" : "Need " + x)),
      );
    }
  },
  "Single resource type. Claims below holdings are raised to current holdings.",
);
lab(
  39,
  "Inheritance:Off/On|Medium task:5:1:12|Lock time:3:1:8",
  "High blocked|Lock left|Medium left",
  (e, p, m, l) => {
    let b = 0;
    while (m + l) {
      let low = l && (p || !m);
      if (l) b++;
      if (low) l--;
      else m--;
      e(
        low ? "Lock owner runs" : "Medium task runs",
        [b, l, m],
        [l ? "High waits" : "High released"],
      );
    }
  },
  "The high-priority job needs only the lock.",
);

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

lab(
  51,
  "Gate:AND/OR/XOR/NAND/NOR/XNOR|Delay (ns):3:1:10",
  "A|B|Output",
  (e, g, d) =>
    R(4, (i) => {
      let a = i >> 1,
        b = i % 2,
        o = [a & b, a | b, a ^ b][g % 3] ^ +(g > 2);
      e("Stable after " + d + " ns", [a, b, o], [a, b, "Out " + o]);
    }),
);
const ab = "A:23:0:255|B:13:0:255";
lab(
  52,
  ab + "|Design:Ripple/Lookahead",
  "Sum bits|Carry|Gate depth",
  (e, a, b, p) => {
    let c = 0,
      s = 0;
    R(8, (i) => {
      let x = ((a >> i) & 1) + ((b >> i) & 1) + c;
      c = x >> 1;
      s |= (x & 1) << i;
      e(
        "Bit " + i,
        [s, c, p ? 2 * C(L(i + 1)) + 2 : 2 * (i + 1)],
        [bin(s), "Carry " + c],
      );
    });
  },
  "Illustrative prefix-tree and ripple depth estimates.",
);
lab(
  53,
  ab + "|Operation:Add/Subtract/AND/OR/XOR",
  "Result|Carry or borrow|Signed overflow",
  (e, a, b, p) => {
    let v = [a + b, a - b, a & b, a | b, a ^ b][p],
      x = (a << 24) >> 24,
      y = (b << 24) >> 24,
      z = [x + y, x - y, 0, 0, 0][p];
    e("Load operands", [0, 0, 0], [bin(a), bin(b)]);
    e(
      "Commit 8-bit result",
      [v & 255, +(v > 255 || v < 0), +(z < -128 || z > 127)],
      [bin(v)],
    );
  },
);
for (let id of [54, 55])
  lab(
    id,
    ab,
    "Product|Shifted operand|Adds or subs",
    (e, a, b) => {
      let s = 0,
        n = 0;
      if (id === 55) a = (a << 24) >> 24;
      R(8, (i) => {
        let f =
          id === 54 ? (b >> i) & 1 : (((b << 1) >> i) & 1) - ((b >> i) & 1);
        if (f) n++;
        s += f * (a << i);
        e(
          ["Subtract", "Skip", "Add"][1 + f] + " at bit " + i,
          [s, a << i, n],
          [bin(s, 16)],
        );
      });
    },
    id === 55
      ? "Inputs are 8-bit patterns interpreted as signed two’s complement."
      : "Unsigned operands.",
  );
lab(
  56,
  "Dividend:137:0:255|Divisor:9:1:32|Method:Restoring/Non-restoring",
  "Quotient|Remainder|Operations",
  (e, a, b, p) => {
    let q = 0,
      r = 0,
      n = 0;
    R(8, (i) => {
      r = 2 * r + ((a >> (7 - i)) & 1) + (r < 0 ? b : -b);
      n++;
      q = q * 2 + +(r >= 0);
      if (r < 0 && (!p || i === 7)) {
        r += b;
        n++;
      }
      e("Process bit " + (7 - i), [q, r, n], [bin(q), r]);
    });
  },
);
sweep(
  57,
  "Fraction bits:10:1:18|Value:3.14159:0.001:99:0.00001|Rounding:Nearest/Down/Up",
  "Rounded value|Error ppm|Fraction bits",
  (i, x, p) => {
    let u = 2 ** (F(L(x)) - i),
      r = [round, F, C][p](x / u) * u;
    return [[r, (1e6 * abs(x - r)) / x, i], [r.toPrecision(8)]];
  },
);
lab(
  58,
  "Input bits:@1010101101|Pattern:@101",
  "Matched prefix|Detections",
  (e, s, p) => {
    let a = s.replace(/[^01]/g, "") || "0",
      b = p.replace(/[^01]/g, "") || "0",
      n = 0;
    R(a.length, (i) => {
      let k = min(i + 1, b.length);
      while (k && !a.slice(0, i + 1).endsWith(b.slice(0, k))) k--;
      if (k === b.length) n++;
      e("Read " + a[i], [k, n], [a.slice(0, i + 1), b.slice(0, k)]);
    });
  },
);
sweep(
  59,
  "Transition tick:16:1:30|Clock edge:10:1:24|Setup:3:1:8|Hold:2:1:8",
  "Edge distance|Margin|Violation",
  (i, t, s, h) => {
    let m = i < t ? t - i - s : i - t - h;
    return [[abs(t - i), m, +(m < 0)], [m < 0 ? "Unsafe" : "Stable"]];
  },
);
lab(
  60,
  "Logic delays (ns):@4 2 8 5 3|Register cost (ns):1:0:6",
  "Stages|Period ns|MHz",
  (e, s, d) => {
    let a = seq(s);
    R(a.length, (i) => {
      let q = [...a.slice(0, i), sum(a.slice(i))],
        t = max(...q) + d;
      e("Partition after " + i + " gates", [i + 1, t, 1000 / max(0.01, t)], q);
    });
  },
);

lab(61, "Initial R0:3:0:99|Immediate:5:1:25", "PC|R0|R1", (e, x, k) => {
  let y = 0;
  ["ADD R0, " + k, "MOV R1, R0", "MUL R1, " + k, "SUB R0, 1"].forEach(
    (op, i) => {
      for (let stage of ["Fetch", "Decode", "Execute"]) {
        if (stage === "Execute") {
          if (!i) x += k;
          if (i === 1) y = x;
          if (i === 2) y *= k;
          if (i === 3) x--;
        }
        e(stage + " · " + op, [i * 4, x, y], [op, stage]);
      }
    },
  );
});
lab(
  62,
  "Opcode:3:0:15|Register:4:0:15|Immediate:27:0:255",
  "Instruction|Bits",
  (e, o, r, x) =>
    [o << 12, (o << 12) | (r << 8), (o << 12) | (r << 8) | x].forEach((v, i) =>
      e(
        "Encode " + ["opcode", "register", "immediate"][i],
        [v, [4, 8, 16][i]],
        [bin(v, 16)],
      ),
    ),
);
lab(
  63,
  "Base:4096:0:65535|Index:6:0:64|Scale:4:1:8|Offset:8:0:255",
  "Address|Added bytes",
  (e, b, i, s, d) =>
    [b, i * s, d].reduce((v, x, j) => {
      e(["Base", "Scaled index", "Displacement"][j], [v + x, x]);
      return v + x;
    }, 0),
);
sweep(
  64,
  "Instruction count:18:1:80|Load every N:3:1:8|Stage ns:2:1:10",
  "Single-cycle ns|Multicycle ns|Loads",
  (i, n, d) => [[5 * i * d, (3 * i + 2 * F(i / n)) * d, F(i / n)]],
  "Loads require five stages, arithmetic requires three. Equal stage delays.",
);
for (let id = 65; id <= 69; id++)
  lab(
    id,
    "Instructions:10:3:24|" +
      [
        "Pipeline depth:5:3:8",
        "Forwarding:Enabled/Disabled",
        "Independent gap:0:0:4",
        "Memory ports:Shared/Split",
        "Resolution stage:3:1:5",
      ][id - 65],
    "Cycles|Bubbles|CPI",
    (e, n, p) => {
      let depth = id === 65 ? p : 5,
        stalls = 0,
        t = 0;
      R(n, (i) => {
        let b = [
          0,
          i % 2 ? p * 2 : 0,
          i % (2 + p) === p + 1 ? max(0, 1 - p) : 0,
          i >= 3 && i % 3 === 0 ? 1 - p : 0,
          i && i % 4 === 0 ? p - 1 : 0,
        ][id - 65];
        t += b + 1;
        stalls += b;
        e(
          "I" + i + " retires after " + b + " bubbles",
          [t + depth - 1, stalls, (t + depth - 1) / (i + 1)],
          R(depth, (j) => "S" + (j + 1) + " @ " + (t + j)),
        );
      });
    },
    [
      "Independent instructions.",
      "Every second instruction consumes the previous ALU result.",
      "A load followed by independent work and a consumer.",
      "A load every three instructions conflicts with fetch.",
      "Every fourth instruction is a mispredicted branch.",
    ][id - 65],
  );
sweep(
  70,
  "Unroll factor:8:1:16|Registers:8:2:32|Elements:64:8:256",
  "Cycles per element|Spills|Branches",
  (i, r, n) => {
    let a = C(n / i),
      b = max(0, 2 * i - r) * a;
    return [[(n + 2 * a + 2 * b) / n, b, a]];
  },
  "Two registers per copy, two ticks for a branch or spill.",
);

for (let id of [71, 72])
  lab(
    id,
    (id === 71
      ? "Predictor:One bit/Two bit/Always taken"
      : "History bits:3:1:8") + "|Outcomes (T or N):@TTTNTTTNTTTNTTTN",
    "Misses|Accuracy %|Counter",
    (e, p, s) => {
      let a = s.toUpperCase().replace(/[^TN]/g, "") || "T",
        g = id === 72,
        k = g || p ? 3 : 1,
        t = R(g ? 2 ** p : 1, () => k),
        m = 0,
        h = 0;
      [...a].forEach((c, i) => {
        let v = c === "T",
          j = g ? (h ^ i % 4) % t.length : 0,
          b = t[j] > k / 2;
        if (v !== b) m++;
        if (g || p !== 2) t[j] = clamp(t[j] + (v ? 1 : -1), 0, k);
        h = (2 * h + +v) % t.length;
        e(
          "Predicted " + (b ? "T" : "N") + " · observed " + c,
          [m, pct(i + 1 - m, i + 1), t[j]],
          ["Index " + j, "History " + h, "State " + t[j]],
        );
      });
    },
    "Counters start strongly taken. The history variant uses four repeating branch sites.",
  );
lab(
  73,
  "Entries:4:1:16|Branch PCs:@1 2 3 5 1 2 6 3 5 2",
  "Hits|Conflicts|Hit rate %",
  (e, n, s) => {
    let a = {},
      h = 0,
      c = 0;
    seq(s).forEach((v, i) => {
      let j = v % n;
      if (a[j] === v) h++;
      else if (j in a) c++;
      a[j] = v;
      e(
        "Branch " + v + " maps to " + j,
        [h, c, pct(h, i + 1)],
        Object.entries(a).map(([k, v]) => k + " → " + v),
      );
    });
  },
);
lab(
  74,
  "Destinations:@1 2 1 3 2 1|Initial registers:4:1:16",
  "Mappings|Rewrites|Physical ID",
  (e, s, n) => {
    let a = {},
      r = 0;
    seq(s).forEach((v, i) => {
      v %= n;
      if (v in a) r++;
      a[v] = n + i;
      e(
        "Rename R" + v,
        [i + 1, r, n + i],
        Object.entries(a).map(([k, x]) => "R" + k + " → P" + x),
      );
    });
  },
);
for (let id of [75, 76, 77, 80])
  lab(
    id,
    "Latencies:@5 2 3 2 1 4 1 2|" +
      {
        75: "Functional units:2:1:6",
        76: "Reservation stations:4:1:10",
        77: "ROB entries:4:1:12",
        80: "Issue width:2:1:6",
      }[id] +
      "|Dependency gap:2:1:8|Result buses:1:1:4",
    "Retired|IPC|Issue stalls",
    (e, s, n, g, b) => {
      let a = seq(s)
          .slice(0, 20)
          .map((v, i) => ({ left: clamp(v, 1, 12), dep: i - g, state: "new" })),
        next = 0,
        ret = 0,
        stall = 0;
      for (let t = 1; ret < a.length && t < 500; t++) {
        let logs = [],
          w = id === 80 ? n : 1,
          bus = b;
        for (let [i, v] of a.entries())
          if (v.state === "run" || v.state === "wait") {
            if (v.left) v.left--;
            if (!v.left) {
              if (bus) {
                bus--;
                v.state = "done";
                logs.push("broadcast T" + i);
              } else v.state = "wait";
            }
          }
        while (a[ret]?.state === "done") {
          a[ret++].state = "retired";
          if (id === 77) break;
        }
        let before = next;
        while (w-- && next < a.length) {
          let active = a.filter((v) =>
            ["run", "wait", "queued"].includes(v.state),
          ).length;
          if (id === 77 ? next - ret >= n : id !== 80 && active >= n) break;
          if (
            id === 75 &&
            a
              .slice(0, next)
              .some(
                (r, j) =>
                  j % 4 === next % 4 && !["done", "retired"].includes(r.state),
              )
          )
            break;
          a[next].state = "queued";
          logs.push("issue T" + next++);
        }
        if (before === next && next < a.length) stall++;
        for (let [i, v] of a.entries())
          if (
            v.state === "queued" &&
            (v.dep < 0 || ["done", "retired"].includes(a[v.dep].state))
          )
            v.state = "run";
        e(
          "Cycle " + t + " · " + (logs.join(", ") || "execute"),
          [ret, ret / t, stall],
          a.map(
            (v, i) =>
              "T" +
              i +
              " " +
              (v.state === "queued"
                ? "needs T" + v.dep
                : v.state === "run"
                  ? v.left + " left"
                  : v.state),
          ),
        );
      }
    },
    "Teaching model. Instruction i reads tag i − gap. Issue is in order, execution can overlap, broadcasts wake dependents, retirement is ordered. Latencies are capped at 12. No memory speculation. The scoreboard blocks overlapping writes to the same destination in a four-register rotation. Tomasulo uses fresh tags.",
  );
lab(
  78,
  "Unresolved cycles:6:1:18|Width:3:1:6|Prediction:Wrong/Correct",
  "In flight|Squashed|Committed",
  (e, n, w, p) => {
    R(n, (i) => e("Issue speculative bundle " + i, [(i + 1) * w, 0, 0]));
    e(p ? "Commit speculative path" : "Restore rename checkpoint", [
      0,
      p ? 0 : n * w,
      p ? n * w : 0,
    ]);
  },
);
lab(
  79,
  "Store resolves at:6:1:12|Load address:8:0:16|Store address:8:0:16",
  "Issued loads|Replays|Forwarded",
  (e, n, a, b) => {
    R(n, (i) => e("Speculative load " + i, [i + 1, 0, 0]));
    e("Store address becomes known", [n, a === b ? n : 0, a === b ? n : 0]);
  },
);

lab(
  81,
  "Channels:2:1:8|Banks:4:1:16|Stride:3:1:128",
  "Channel|Bank|Row",
  (e, c, b, s) =>
    R(24, (i) => {
      let x = i * s;
      e(
        "Block " + x,
        [x % c, F(x / c) % b, F(x / (b * c * 8))],
        ["Column " + (F(x / (c * b)) % 8)],
      );
    }),
);
for (let id of [82, 83])
  lab(
    id,
    (id === 82 ? "Row policy:Open/Closed" : "Schedule:FCFS/Ready row first") +
      "|Rows:@2 2 1 3 2 1 4 4 1 3",
    "Hits|Total ticks|Mean completion",
    (e, p, s) => {
      let a = seq(s),
        r = -1,
        h = 0,
        t = 0,
        w = 0,
        i = 0;
      while (a.length) {
        let j = id === 83 && p ? max(0, a.indexOf(r)) : 0,
          v = a.splice(j, 1)[0];
        t += v === r ? 1 : 5;
        w += t;
        if (v === r) h++;
        e("Row " + v + (v === r ? " hit" : " activate"), [h, t, w / ++i], a);
        r = id === 82 && p ? -1 : v;
      }
    },
    "All requests arrive at zero. Hits take one tick and activations five.",
  );
lab(
  84,
  "Banks:8:1:24|Stride:2:1:16",
  "Busy banks|Finish tick|Requests per tick",
  (e, n, s) => {
    let a = R(n, () => 0);
    R(32, (i) => {
      a[(i * s) % n] += 4;
      e(
        "Request " + i + " enters bank " + ((i * s) % n),
        [a.filter(Boolean).length, max(...a), (i + 1) / max(...a)],
        a,
      );
    });
  },
);
lab(
  85,
  "Refresh interval:12:2:30|Refresh ticks:3:1:10",
  "Blocked|Available|Lost %",
  (e, n, d) => {
    let b = 0;
    R(60, (i) => {
      let r = i % n < d;
      b += +r;
      e(r ? "Refreshing" : "Accept requests", [b, i + 1 - b, pct(b, i + 1)]);
    });
  },
);
lab(
  86,
  "Batch limit:3:1:8|Switch cost:2:0:8",
  "Switches|Elapsed|Last read",
  (e, n, c) => {
    let t = 0,
      s = 0,
      r = 0;
    R(24, (i) => {
      let w = F(i / n) % 2;
      if (i && i % n === 0) {
        s++;
        t += c;
      }
      t++;
      if (!w) r = t;
      e(w ? "Write burst" : "Read burst", [s, t, r]);
    });
  },
);
sweep(
  87,
  "Outstanding limit:12:1:32|Latency:16:1:80",
  "Finish tick|Requests per 100 ticks",
  (i, d) => {
    let t = C(64 / i) * d + (63 % i);
    return [[t, 6400 / t]];
  },
  "64 requests, one issue per tick, fixed-latency slots recycled in waves.",
);
sweep(
  88,
  "Burst words:24:1:64|Setup cycles:5:1:20",
  "Total cycles|Utilization %|Bytes per cycle",
  (i, d) => [[i + d, pct(i, i + d), (4 * i) / (i + d)]],
);
lab(
  89,
  "Mesh side:5:2:10|Routing:XY/YX|Packets:15:2:50",
  "Hops|Peak link load|Mean hops",
  (e, n, p, k, r) => {
    let a = {},
      h = 0;
    R(k, (i) => {
      let x = F(r() * n),
        y = F(r() * n),
        path = [x + "," + y];
      for (let j of p ? [1, 0] : [0, 1])
        while (j ? y : x) {
          let src = x + "," + y;
          if (j) y--;
          else x--;
          let dst = x + "," + y;
          path.push(dst);
          h++;
          let s = src + ">" + dst;
          a[s] = (a[s] || 0) + 1;
        }
      e(
        "Packet " + i + " to (0,0)",
        [path.length - 1, max(0, ...Object.values(a)), h / (i + 1)],
        path,
      );
    });
  },
);
lab(
  90,
  "Placement:First touch/Interleaved/Socket 0|Remote cost:3:1:8",
  "Remote|Remote %|Time",
  (e, p, c) => {
    let r = 0;
    R(32, (i) => {
      let cpu = F(i / 4) % 2,
        mem = [cpu, i % 2, 0][p];
      r += +(cpu !== mem);
      e("Socket " + cpu + " reads node " + mem, [
        r,
        pct(r, i + 1),
        i + 1 + r * (c - 1),
      ]);
    });
  },
);

lab(
  91,
  "Spacing (bytes):8:1:128|Line bytes:64:8:128",
  "Writes|Invalidations",
  (e, s, b) =>
    R(16, (i) =>
      e("Core " + (i % 2) + " writes block " + F(((i % 2) * s) / b), [
        i + 1,
        s < b ? i : 0,
      ]),
    ),
);
for (let id of [92, 93, 94])
  lab(
    id,
    "Cores:4:2:12|Operations:@R0 R0 W0 R1 R2 W1 W1 R0",
    "Transactions|Invalidations|Messages",
    (e, n, s) => {
      let a = R(n, () => "I"),
        b = 0,
        c = 0,
        m = 0;
      for (let op of s.toUpperCase().match(/[RW]\d+/g) || ["R0"]) {
        let j = +op.slice(1) % n,
          r = op[0] === "R",
          peers = R(n).filter((i) => i !== j && a[i] !== "I");
        if (a[j] === "I" || (!r && a[j] === "S")) {
          b++;
          m += id === 94 ? 1 + peers.length : n - 1;
          for (let i of peers) {
            a[i] = r ? "S" : "I";
            if (!r) c++;
          }
          a[j] = r ? (id !== 92 && !peers.length ? "E" : "S") : "M";
        }
        if (!r) a[j] = "M";
        e(
          op + " · core " + j,
          [b, c, m],
          a.map((s, i) => "C" + i + " " + s),
        );
      }
    },
    "One shared line. Enter R0 for core 0 read or W1 for core 1 write. Message counts cover request fan-out.",
  );
for (let id of [95, 96, 97])
  lab(
    id,
    id === 97
      ? "Ordering:Relaxed/Release and acquire"
      : id === 95
        ? "Model:Sequential/Buffered"
        : "Fence:None/Both threads",
    "Allowed pairs|Forbidden pairs",
    (e, p) => {
      let n = 0;
      R(4, (i) => {
        let ok =
          id === 97 ? !(p && i === 2) : i !== 0 || !!(id === 95 ? p : !p);
        n += +ok;
        e(
          "(" +
            F(i / 2) +
            ", " +
            (i % 2) +
            ") " +
            (ok ? "allowed" : "excluded"),
          [n, i + 1 - n],
        );
      });
    },
    id === 97
      ? "Enumerate flag and payload reads. A release flag observed by an acquiring reader publishes the earlier payload."
      : "Two threads each store 1 then read the other variable. Enumerates possible read pairs.",
  );
sweep(
  98,
  "Threads:16:1:32|Updates:50:1:100|Counter:Global/Sharded",
  "Ticks|Updates per tick",
  (i, n, p) => {
    let t = p ? n + i : i * n;
    return [[t, (i * n) / t]];
  },
);
lab(
  99,
  "Contenders:8:1:32|Retry:All at once/Serialized",
  "Successes|Retries|Attempts",
  (e, n, p) => {
    let r = 0;
    R(n, (i) => {
      r += p && i ? 0 : n - i - 1;
      e("Thread " + i + " wins", [i + 1, r, r + i + 1]);
    });
  },
);
lab(
  100,
  "Version tag:Off/On|Reuses:2:1:8",
  "Version|Stale CAS accepted",
  (e, p, n) => {
    e("Observe address A", [0, 0]);
    R(n, (i) => {
      e("Remove A", [i * 2 + 1, 0], ["B"]);
      e("Reuse address A", [i * 2 + 2, 0], ["A"]);
    });
    e(p ? "Version mismatch" : "Address still matches", [2 * n, 1 - p]);
  },
);

lab(
  101,
  "CPU ticks:4:1:10|I/O ticks:3:1:10",
  "Ready|Running|Blocked",
  (e, n, d) => {
    let a = [0, 0, 0];
    for (let k of [0, 1, 2, 0, 1]) {
      a[k] += [1, n, d][k];
      e(["Ready", "Running", "Blocked"][k], a.slice());
    }
    e("Exit", a);
  },
);
lab(
  102,
  "Children:4:1:10|Wait:After all/Immediately",
  "Alive|Zombies|Reaped",
  (e, n, p) => {
    let z = 0,
      w = 0;
    e("Fork and exec", [n, z, w]);
    R(n, (i) => {
      z++;
      e("Child " + i + " exits", [n - i - 1, z, w]);
      if (p) e("Parent waits", [n - i - 1, --z, ++w]);
    });
    while (z) e("Reap another child", [0, --z, ++w]);
  },
);
lab(
  103,
  "Copies:3:1:12|Read bytes:8:1:64",
  "References|Shared offset",
  (e, n, b) => {
    R(n, (i) => e("Duplicate descriptor", [i + 2, 0]));
    R(n + 1, (i) => e("Read then close descriptor " + i, [n - i, (i + 1) * b]));
  },
);
lab(
  104,
  "Pipe bytes:32:1:128|Written per tick:10:1:24|Read per tick:5:1:16",
  "Buffered|Blocked ticks|Delivered",
  (e, k, p, c) => {
    let a = 0,
      b = 0,
      d = 0;
    R(24, (i) => {
      if (a + p > k) b++;
      a = min(a + p, k);
      let r = min(c, a);
      a -= r;
      d += r;
      e("Read " + r + " bytes", [a, b, d]);
    });
  },
);
sweep(
  105,
  "Batch size:16:1:64|Records:64:1:512|Call cost:4:1:30",
  "Mode switches|Total ticks",
  (i, n, c) => [[2 * C(n / i), n + C(n / i) * c]],
);
sweep(
  106,
  "Time slice:16:1:50|Save and restore:2:1:8|Warmup:3:0:8",
  "Useful %|Total ticks",
  (i, s, w) => [[pct(i, i + s + w), i + s + w]],
);
sweep(
  107,
  "Polling interval:16:1:40|Events per 100 ticks:8:1:50|IRQ cost:2:1:8",
  "Poll cost|IRQ cost|Mean poll delay",
  (i, n, c) => [[C(100 / i), n * c, i / 2]],
);
sweep(
  108,
  "Ready descriptors:16:1:64|Total descriptors:256:64:2048",
  "Scanned|Ready list visits",
  (i, n) => [[n, i]],
);
sweep(
  109,
  "Workers:12:1:32|I/O slots:16:1:64|I/O ticks:10:1:40",
  "Blocking ticks|Async ticks",
  (i, n, d) => [[C(64 / min(i, n)) * d, C(64 / n) * d]],
  "64 independent requests. Async submission overhead ignored.",
);
sweep(
  110,
  "Transfer words:32:1:128|Setup cost:6:1:40",
  "CPU copy ticks|DMA CPU ticks|CPU saved",
  (i, c) => [[i, c, i - c]],
);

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

for (let id of [121, 122, 125])
  lab(
    id,
    "Expression:@a + b * (c - 2)",
    "Tokens|Operations|Stack depth",
    (e, s) => {
      let a = s.match(/[a-zA-Z]+|\d+|[^\s]/g) || [],
        q = [],
        op = [],
        out = [],
        n = 0,
        i = 0,
        prec = (x) =>
          ["+", "-"].includes(x) ? 1 : ["*", "/"].includes(x) ? 2 : 0;
      function pop() {
        let x = op.pop(),
          b = q.pop(),
          a = q.pop();
        if (!a || !b || !prec(x))
          throw Error("Expected two operands. Check parentheses.");
        let t = "t" + ++n;
        out.push(t + " = " + a + " " + x + " " + b);
        q.push(id === 125 ? t : "(" + a + x + b + ")");
        e("Reduce " + x, [i, n, q.length], id === 125 ? out : q);
      }
      for (let x of a) {
        i++;
        if (id === 121) {
          q.push(x);
          e(
            (prec(x)
              ? "Operator "
              : /[a-zA-Z]/.test(x)
                ? "Name "
                : /\d/.test(x)
                  ? "Integer "
                  : "Symbol ") + x,
            [i, (n += +!!prec(x)), 0],
            q,
          );
          continue;
        }
        if (prec(x)) {
          while (prec(op.at(-1)) >= prec(x)) pop();
          op.push(x);
        } else if (x === "(") op.push(x);
        else if (x === ")") {
          while (op.length && op.at(-1) !== "(") pop();
          if (!op.pop()) throw Error("Missing opening parenthesis");
        } else if (/^\w+$/.test(x)) q.push(x);
        else throw Error("Unsupported symbol " + x);
        e("Read " + x, [i, n, q.length], q);
      }
      if (id !== 121) {
        while (op.length) pop();
        if (q.length !== 1) throw Error("Enter a binary expression");
      }
    },
    "Use names, positive integers, parentheses and binary + − * / operators.",
  );
lab(
  123,
  "Nesting:5:1:10|Shadow every:2:1:6",
  "Depth|Binding depth|Lookup steps",
  (e, n, d) =>
    R(n * 2, (i) => {
      let x = min(i, 2 * n - 1 - i);
      e(
        "Find variable x",
        [x, x - (x % d), (x % d) + 1],
        ["x from scope " + (x - (x % d))],
      );
    }),
);
lab(124, "Iterations:8:1:24|Break at:6:1:24", "Tests|Bodies|Sum", (e, n, k) => {
  let s = 0;
  for (let i = 0; i <= n; i++) {
    let stop = i === n || i === k;
    if (!stop) s += i;
    e(
      stop ? "Exit loop" : "Execute body",
      [i + 1, i, s],
      ["Check", stop ? "Exit" : "Body"],
    );
    if (stop) break;
  }
});
lab(
  126,
  "Condition:True/False|Then value:8:1:100|Else value:3:1:100",
  "Definitions|Value",
  (e, p, x, y) => {
    e("Define x1", [1, x]);
    e("Define x2", [2, y]);
    e("x3 = φ(x1, x2)", [3, p ? y : x], ["Select x" + (p + 1)]);
  },
);
lab(
  127,
  "Repeated expressions:6:1:16|Dead expressions:3:0:8",
  "Instructions|Removed",
  (e, n, d) => {
    let k = 2 * n + d;
    [k, n + d + 1, n + 1, 2].forEach((x, i) =>
      e(
        [
          "Original",
          "Fold repeated constants",
          "Drop unused results",
          "Share a common sum",
        ][i],
        [x, k - x],
      ),
    );
  },
  "Straight-line toy block of repeated additions and constant expressions.",
);
lab(
  128,
  "Registers:3:1:10|Live lengths:@4 6 2 3 5 1 2",
  "In registers|Spills",
  (e, n, s) => {
    let q = [],
      b = 0;
    seq(s).forEach((v, i) => {
      q = q.filter((x) => x > i);
      q.push(i + v);
      if (q.length > n) {
        q.splice(q.indexOf(max(...q)), 1);
        b++;
      }
      e(
        "Allocate value " + i,
        [q.length, b],
        q.map((x) => "Live until " + x),
      );
    });
  },
);
lab(
  129,
  "Units:2:1:8|Latencies:@4 2 8 1 4 2|Order:Original/Longest first",
  "Finish|Issued",
  (e, n, s, p) => {
    let q = R(n, () => 0),
      a = seq(s);
    if (p) a.sort((a, b) => b - a);
    a.forEach((x, i) => {
      let j = q.indexOf(min(...q));
      q[j] += x;
      e("Issue on unit " + j, [max(...q), i + 1], q);
    });
  },
  "Independent operations.",
);
lab(
  130,
  "Base:4096:0:65535|Symbol offsets:@0 8 32 64 128",
  "Address|Patches",
  (e, b, s) =>
    seq(s).forEach((v, i) =>
      e("Patch symbol S" + i, [b + v, i + 1], ["0x" + (b + v).toString(16)]),
    ),
);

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

lab(
  141,
  "Ports:5:2:12|Source and target pairs:@0 1 2 0 1 0 2 1 0 2",
  "Learned|Copies|Floods",
  (e, n, s) => {
    let a = seq(s),
      q = new Set(),
      f = 0,
      c = 0;
    for (let i = 0; i < a.length; i += 2) {
      let x = a[i] % n,
        y = (a[i + 1] || 0) % n;
      q.add(x);
      let h = q.has(y);
      f += +!h;
      c += h ? +(x !== y) : n - 1;
      e(x + " → " + y + (h ? " known" : " flood"), [q.size, c, f], [...q]);
    }
  },
);
for (let id of [142, 150])
  lab(
    id,
    "TTL (ticks):4:1:24|Lookup keys:@1 2 1 1 2 1 3 2 3 1",
    "Requests|Cache hits|Upstream lookups",
    (e, n, s) => {
      let a = {},
        h = 0;
      seq(s).forEach((v, i) => {
        let hit = a[v] > i;
        if (hit) h++;
        else a[v] = i + n;
        e(
          (id === 142 ? "ARP " : "DNS ") + v + (hit ? " cached" : " resolve"),
          [i + 1, h, i + 1 - h],
          Object.entries(a)
            .filter((x) => x[1] > i)
            .map(([k, t]) => k + " expires " + t),
        );
      });
    },
  );
lab(
  143,
  "Destination last octet:177:0:255|Route base octet:160:0:255|Prefix length:27:24:32",
  "Prefix|Matches|Best prefix",
  (e, d, b, p) => {
    let best = 24;
    for (let i of [24, 25, p]) {
      let h = d >> (32 - i) === b >> (32 - i);
      if (h) best = max(best, i);
      e("Check /" + i, [i, +h, best], [bin(d), bin(b)]);
    }
  },
  "All routes share their first 24 bits.",
);
for (let id of [144, 146, 147])
  lab(
    id,
    "A–B:2:1:16|B–C:3:1:16|A–C:8:1:16|A–C link:Online/Failed",
    "To B|To C|Total distance",
    (e, x, y, z, p) => {
      if (p) z = 999;
      let b = x,
        c = z;
      e(
        "A advertises direct links",
        [x, p ? 0 : z, x + (p ? 0 : z)],
        ["A–B", p ? "Down" : "A–C"],
      );
      b = min(x, z + y);
      c = min(z, x + y);
      e(
        id === 144
          ? "Root A · block redundant path"
          : id === 146
            ? "Exchange neighbor distances"
            : "Relax links from nearest neighbor",
        [b, c, b + c],
        [b < x ? "A–C–B" : "A–B", c < z ? "A–B–C" : "A–C"],
      );
    },
    "Three-node triangle, A is root. Positive costs, steady-state paths. Zero initial cost marks an unreachable node.",
  );
lab(145, "TTL:5:1:32|Routers:7:1:24", "TTL left|Hops|Delivered", (e, n, h) =>
  R(min(n, h), (i) =>
    e(i + 1 === n ? "Expired" : i + 1 === h ? "Delivered" : "Forward", [
      n - i - 1,
      i + 1,
      +(i + 1 === h && n > h),
    ]),
  ),
);
lab(
  148,
  "Paths:4:1:16|Flow sizes:@10 80 4 20 30 99 65 1",
  "Peak load|Mean load",
  (e, n, s, r) => {
    let a = R(n, () => 0);
    seq(s).forEach((x, i) => {
      let j = F(r() * n);
      a[j] += x;
      e("Flow " + i + " uses path " + j, [max(...a), avg(a)], a);
    });
  },
);
lab(
  149,
  "Idle timeout:6:1:20|Clients:@1 2 1 3 4 2 5 1",
  "Mappings|Ports issued",
  (e, n, s) => {
    let q = {},
      j = 0;
    seq(s).forEach((v, i) => {
      for (let k in q) if (q[k].t + n <= i) delete q[k];
      q[v] = { t: i, p: q[v]?.p || 4000 + ++j };
      e(
        "Client " + v,
        [Object.keys(q).length, j],
        Object.entries(q).map(([k, x]) => k + " → " + x.p),
      );
    });
  },
);

sweep(
  151,
  "Packet KiB:12:1:64|Link Mbps:100:1:1000|Distance km:800:1:20000",
  "Serialize ms|Propagate ms|Total ms",
  (i, b, d) => [[(8.192 * i) / b, d / 200, (8.192 * i) / b + d / 200]],
  "Propagation speed 200,000 km/s.",
);
sweep(
  152,
  "Window:16:1:64|RTT ms:12:1:100|Link Mbps:10:1:100",
  "Goodput Mbps|Utilization %",
  (i, t, b) => {
    let v = min(b, (i * 12) / t);
    return [[v, pct(v, b)]];
  },
  "1500-byte payload, RTT includes serialization.",
);
lab(
  153,
  "Policy:Go back N/Selective repeat|Window:8:2:20|Loss index:3:0:18",
  "Delivered|Retransmits",
  (e, p, n, l) => {
    l %= n;
    R(n, (i) => e("Send " + i, [min(l, i + 1), 0]));
    let r = p ? 1 : n - l;
    R(r, (i) => e("Resend " + (l + i), [p ? n : l + i + 1, i + 1]));
  },
  "One window, one loss. Delivery is in order.",
);
lab(
  154,
  "Close:Client first/Server first/Simultaneous|RTT ms:40:1:160",
  "Messages|Elapsed ms",
  (e, p, t) =>
    [
      "SYN",
      "SYN ACK",
      "ACK",
      ...(p === 2
        ? ["Both FIN", "Both ACK"]
        : [p ? "Server FIN" : "Client FIN", "ACK", "Peer FIN", "ACK"]),
    ].forEach((m, i) =>
      e(m, [i + 1 + (p === 2 ? max(0, i - 2) : 0), ((i + 1) * t) / 2]),
    ),
);
lab(
  155,
  "Window:12:2:40|Sender:6:1:16|Reader:2:1:12",
  "Advertised|Buffered|Limited ticks",
  (e, n, s, r) => {
    let a = 0,
      b = 0;
    R(16, (i) => {
      b += +(a + s > n);
      a = max(0, min(a + s, n) - r);
      e("Advertise " + (n - a), [n - a, a, b]);
    });
  },
);
lab(
  156,
  "Loss every:9:3:24|Threshold:12:2:32",
  "Window|Threshold|Losses",
  (e, n, t) => {
    let w = 1,
      l = 0;
    R(40, (i) => {
      let a = (i + 1) % n === 0;
      let text = a
        ? "Fast recovery"
        : w < t
          ? "Slow start"
          : "Congestion avoidance";
      if (a) {
        t = max(2, F(w / 2));
        w = t;
        l++;
      } else w += w < t ? w : 1;
      e(text, [w, t, l]);
    });
  },
  "Reno round model with triple duplicate ACK events. Ignores transient window inflation.",
);
lab(
  157,
  "RTT samples ms:@40 41 38 48 230 45 40 52|Weight %:12:1:90",
  "Smoothed RTT|RTO|Timeouts",
  (e, s, w) => {
    let a = seq(s),
      t = a[0],
      d = t / 2,
      n = 0;
    a.forEach((x, i) => {
      if (i) {
        n += +(x > t + 4 * d);
        d = 0.75 * d + 0.25 * abs(x - t);
        t += ((x - t) * w) / 100;
      }
      e("RTT " + x + " ms", [t, t + 4 * d, n]);
    });
  },
  "Illustrative estimator without a timeout floor.",
);
lab(
  158,
  "Buffer:30:1:100|Arrival rate:8:1:20|Drain rate:6:1:20",
  "Queued|Delay ticks|Drops",
  (e, n, a, d) => {
    let q = 0,
      l = 0;
    R(32, (i) => {
      q += a;
      l += max(0, q - n);
      q = max(0, min(q, n) - d);
      e("Drain queue", [q, q / d, l]);
    });
  },
);
lab(
  159,
  "Type:Token bucket/Leaky bucket|Capacity:8:1:20|Rate:3:1:10|Bursts:@8 2 0 0 8 10 0 3",
  "Level|Sent|Dropped",
  (e, p, n, r, s) => {
    let q = p ? 0 : n,
      d = 0,
      t = 0;
    for (let x of seq(s)) {
      if (p) {
        d += max(q + x - n, 0);
        q = min(n, q + x);
        t += min(q, r);
        q = max(q - r, 0);
      } else {
        q = min(n, q + r);
        d += max(0, x - q);
        t += min(x, q);
        q = max(q - x, 0);
      }
      e("Receive " + x, [q, t, d]);
    }
  },
);
lab(
  160,
  "Discipline:FIFO/Fair|Flow A:12:1:32|Flow B:4:1:20",
  "A left|B left|B finish",
  (e, p, a, b) => {
    let i = 0,
      t = 0;
    while (a + b) {
      let x = a && (!b || !p || i % 2 === 0);
      if (x) a--;
      else b--;
      i++;
      if (!b && !t) t = i;
      e("Serve " + (x ? "A" : "B"), [a, b, t]);
    }
  },
);

for (let id of [161, 162, 164, 212])
  lab(
    id,
    {
      161: "Workers:3:1:12|Service ticks:6:1:20",
      162: "Servers:4:2:12|Routing:Round robin/Least unfinished work/Weighted",
      164: "Threads:6:1:16|Connections:3:1:12",
      212: "Max batch:8:1:20|Timeout:5:0:30",
    }[id] + "|Arrival gap:2:1:10",
    "Mean delay|p95 delay|Jobs per 100 ticks",
    (e, n, p, d) => {
      let q = R(id === 212 ? 1 : id === 164 ? min(n, p) : n, () => 0),
        a = [];
      for (let i = 0; i < 60; ) {
        let t = i * d,
          k = id === 212 ? min(n, F(p / d) + 1, 60 - i) : 1,
          j =
            id === 162 && !p
              ? i % n
              : id === 162 && p === 2
                ? max(0, (i % (n + 1)) - 1)
                : q.indexOf(min(...q)),
          start = max(q[j], t + (id === 212 ? (k === n ? (k - 1) * d : p) : 0)),
          cost =
            id === 161 ? p : id === 162 ? (j ? 6 : 3) : id === 164 ? 12 : 4 + k;
        q[j] = start + cost;
        R(k, (h) => a.push(q[j] - t - h * d));
        i += k;
        e(
          "Assign " + k + " to worker " + j,
          [
            avg(a),
            a.slice().sort((x, y) => x - y)[C(0.95 * i) - 1],
            (100 * i) / max(...q),
          ],
          q,
        );
      }
    },
    "60 jobs. Delay includes service. Worker values are completion ticks. " +
      (id === 162 ? "Server 0 runs twice as fast." : ""),
  );
lab(
  163,
  "Window:5:1:12|Limit:3:1:10|Rule:Fixed/Sliding|Arrivals:@0 1 4 4 5 5 6 7 8",
  "Accepted|Rejected",
  (e, n, l, p, s) => {
    let q = [],
      a = 0;
    seq(s)
      .sort((a, b) => a - b)
      .forEach((v, i) => {
        q = q.filter((t) => (p ? v - t < n : F(v / n) === F(t / n)));
        let ok = q.length < l;
        if (ok) {
          q.push(v);
          a++;
        }
        e((ok ? "Allow" : "Reject") + " at " + v, [a, i + 1 - a], q);
      });
  },
);
lab(
  165,
  "Capacity:3:1:12|TTL:8:1:32" + refs,
  "Origin calls|Hits",
  (e, n, d, s) => {
    let q = [],
      t = {},
      b = 0;
    seq(s).forEach((x, i) => {
      q = q.filter((k) => t[k] > i);
      if (!q.includes(x)) {
        t[x] = i + d;
        b++;
      }
      q = [x, ...q.filter((k) => k !== x)].slice(0, n);
      e("Get key " + x, [b, i + 1 - b], q);
    });
  },
);
sweep(
  166,
  "Concurrent misses:16:1:64|Coalesce:Enabled/Disabled",
  "Origin calls|Waiters",
  (i, p) => [[p ? i : 1, p ? 0 : i - 1]],
);
lab(
  167,
  "Clients:12:1:64|Retries:4:1:6|Delay:Fixed/Exponential/Jitter",
  "Attempts|Peak per tick",
  (e, n, k, p, r) => {
    let a = R(n, () => 0),
      q = {};
    R(k + 1, (j) => {
      R(n, (i) => {
        a[i] += j ? [1, 2 ** j, F(r() * 2 ** j) + 1][p] : 0;
        q[a[i]] = (q[a[i]] || 0) + 1;
      });
      e("Attempt " + (j + 1), [n * (j + 1), max(...Object.values(q))], a);
    });
  },
);
lab(
  168,
  "Failure threshold:3:1:6|Cooldown:5:1:12|Outage ticks:13:2:28",
  "Failed|Blocked|Successful",
  (e, n, d, k) => {
    let f = 0,
      b = 0,
      t = 0,
      a = 0;
    R(36, (i) => {
      let m = "Closed";
      if (i < t) {
        b++;
        m = "Open";
      } else {
        if (a >= n) m = "Half-open";
        if (i < k) {
          f++;
          if (++a >= n) t = i + d + 1;
        } else a = 0;
      }
      e(m, [f, b, i + 1 - b - f]);
    });
  },
);
lab(
  169,
  "Capacity:16:1:60|Policy:Reject/Slow producer|Production:8:1:20|Drain:4:1:16",
  "Queue|Rejected|Deferred",
  (e, n, p, x, d) => {
    let a = 0,
      l = 0;
    R(24, (i) => {
      a += x;
      l += max(a - n, 0);
      a = max(0, min(n, a) - d);
      e("Apply capacity limit", [a, p ? 0 : l, p ? l : 0]);
    });
  },
);
sweep(
  170,
  "Fan-out:18:1:64|Slow chance %:2:1:20|Slow ms:300:30:1000",
  "Slow requests %|p99 ms",
  (i, p, d) => {
    let f = (1 - p / 100) ** i;
    return [[100 * (1 - f), f >= 0.99 ? 20 : d]];
  },
  "Independent calls take either 20 ms or the chosen slow time. Wait for all.",
);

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

const nativeDefs = [
  ["Subscribers:4:1:12|Delivery:Queue/Pub-sub", "Published|Deliveries"],
  [
    "Failure:Before processing/Before ACK/After ACK|Retries:2:0:5",
    "Attempts|Effects|Duplicates",
  ],
  ["Partitions:12:1:40|Consumers:6:1:16", "Consumers|Idle|Max assignments"],
  [
    "Partitions:5:2:16|Hot share %:60:0:100|Service:4:1:16",
    "Peak lag|Total lag",
  ],
  [
    "Batch cap:8:1:24|Timeout:5:1:20|Arrival gap:2:1:8",
    "Dispatched|Batch size|Max wait",
  ],
  ["Dedup window:5:0:12|Repeat gap:4:1:12", "Events|Effects|Duplicates"],
  ["Retry limit:3:0:8|Bad every:4:2:8", "Attempts|Quarantined|Healthy"],
  ["Window width:6:1:16|Slide:3:1:12", "Open windows|Memberships"],
  [
    "Allowed lateness:3:0:12|Delay every third:6:0:16",
    "Event time|Watermark|Dropped",
  ],
  ["Checkpoint interval:6:1:16|Failure tick:23:1:64", "Processed|Saved|Replay"],
  [
    "Layers:8:2:16|Change from layer:4:1:16|Layer MiB:16:1:100",
    "Reused MiB|Rebuilt MiB",
  ],
  [
    "Processes:8:1:24|PID namespace:Isolated/Shared|Mounts:Isolated/Shared",
    "Visible PIDs|Mount groups",
  ],
  ["Quota:4:1:12|Period:8:1:20", "Run ticks|Throttled|CPU %"],
  [
    "Limit MiB:128:16:512|Growth:12:1:64|Reclaimable MiB:32:0:100",
    "Resident MiB|Reclaimed|Failures",
  ],
  [
    "Nodes:4:2:8|Policy:Spread/Pack|Pod CPU:3:1:8|Pod GiB:4:1:16",
    "Placed|Pending|Active nodes",
  ],
  [
    "Target %:65:10:100|Startup ticks:3:1:10|Stabilize ticks:4:0:10",
    "Demand|Ready|Pending",
  ],
  [
    "Replicas:8:2:20|Surge:2:1:5|Readiness ticks:3:1:8",
    "Old|New ready|Pending",
  ],
  [
    "Startup:8:1:20|Probe interval:2:1:8|Failure limit:5:1:12",
    "Ready|Restarts|Failures",
  ],
  [
    "Displaced pods:10:1:32|Spare slots:6:0:32|Detection:3:1:10",
    "Pending|Restored",
  ],
  [
    "Startup ticks:6:1:16|Burst duration:15:1:32|Pods per node:5:1:16",
    "Demand|Nodes|Pending pods",
  ],
  [
    "Billions of parameters:12:1:80|Bytes per weight:2:1:4|Optimizer bytes:8:0:16",
    "Weights GB|Optimizer GB|Total GB",
  ],
  null,
  [
    "Sequence × 128:12:1:64|Heads:16:1:64|Tile:64:8:256",
    "Full scores MiB|One tile per head MiB",
  ],
  [
    "Context × 128:24:1:128|KV heads:8:1:64|Layers:32:1:96|Batch:4:1:32",
    "Tokens|KV MiB",
  ],
  [
    "Block tokens:16:1:64|Sequence count:12:1:40",
    "Used tokens|Allocated|Waste",
  ],
  [
    "Slots:4:1:8|Batching:Continuous/Fixed|Requests:16:2:48",
    "Active|Tokens|Completed",
  ],
  [
    "Prompt tokens:128:8:1024|Chunk size:32:1:256|Active decodes:8:1:32",
    "Prefilled|Decoded|Step cost",
  ],
  [
    "Devices:8:2:32|Tensor MiB:128:1:1024|GB per second:50:1:400",
    "Rounds|MiB per device|Time ms",
  ],
  ["Stages:4:2:16|Microbatches:8:1:64", "Busy stages|Idle %|Finished"],
  [
    "Devices:8:1:32|Weights GiB:32:1:256|Activation GiB:4:1:64|Layout:Data/Tensor/Pipeline",
    "Per device GiB|Transfer GiB",
  ],
  [
    "Reload:16:1:100|Clock MHz:8:1:100|Prescaler:16:1:256",
    "Counter|Elapsed µs|Interrupts",
  ],
  ["Duty %:40:0:100|Period:20:2:64", "Output|Counter|Average %"],
  ["Byte:85:0:255|Clock error %:4:-20:20", "TX bit|RX bit|Errors"],
  ["Byte:157:0:255|Phase:Matched/Opposite", "Sent|Received|Shift register"],
  ["Controller A:68:0:127|Controller B:72:0:127", "A bit|B bit|Bus"],
  [
    "Handler ticks:6:1:16|High arrival:3:1:12|Nesting:On/Off",
    "Low left|High left|High wait",
  ],
  [
    "Policy:EDF/Rate monotonic|Period A:4:2:12|Period B:7:3:16|Work per release:2:1:6",
    "Running task|Misses|Backlog",
  ],
  ["Timeout:6:1:16|Block starts:9:1:18|Block ticks:8:1:24", "Timer|Resets"],
  [
    "Signal Hz:7:1:90|Sample Hz:40:4:120|Bits:5:1:12",
    "Input|Quantized|Error × 1000",
  ],
  [
    "Acquisition ticks:4:1:12|Processing ticks:6:1:16|Buffers:2:1:2",
    "Completed|Dropped|Queued",
  ],
  ["Workers:32:1:128|Serial %:10:0:100", "Speedup|Efficiency %"],
  [
    "Arithmetic intensity:32:1:128|Peak TFLOPS:12:1:200|Bandwidth GB/s:600:1:4000",
    "Attainable TFLOPS|Compute ceiling",
  ],
  ["Array side:6:2:16|Inner dimension:8:1:32", "Active PEs|MACs|Utilization %"],
  [
    "Tile side:12:1:32|Channels:8:1:64|Dataflow:Weight stationary/Output stationary/Input stationary",
    "Reads|Writes|MACs",
  ],
  [
    "Tile side:24:1:64|Scratch KiB:8:1:128|Matrix side:128:64:512",
    "Required bytes|Fits|Read KiB",
  ],
  [
    "Image side:24:4:128|Kernel:3:1:4|Channels:8:1:32",
    "Image bytes|Expanded bytes",
  ],
  [
    "Fraction bits:8:1:12|Total bits:10:3:16|Value × 100:314:-999:999",
    "Quantized|Error × 1000|Saturated",
  ],
  ["Units:12:1:32|Zeros %:70:0:100", "Nonzeros|Max work|Idle slots"],
  [
    "Tiles:12:1:40|Copy ticks:5:1:30|Compute ticks:7:1:30",
    "Serial ticks|Overlap ticks|Saved ticks",
  ],
  [
    "Clock × 100 MHz:24:1:50|Voltage mV:850:400:1500|Duty %:70:1:100",
    "Power W|Time ms|Energy mJ",
  ],
];
nativeDefs.forEach((d, j) => {
  if (d)
    lab(
      191 + j,
      d[0],
      d[1],
      null,
      "Discrete teaching model. Integer inputs use the units shown. " +
        (d[2] || ""),
    );
});

