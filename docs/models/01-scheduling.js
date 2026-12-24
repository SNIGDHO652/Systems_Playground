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
