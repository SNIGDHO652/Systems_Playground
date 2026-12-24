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
