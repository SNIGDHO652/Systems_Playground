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
