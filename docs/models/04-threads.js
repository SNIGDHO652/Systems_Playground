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
