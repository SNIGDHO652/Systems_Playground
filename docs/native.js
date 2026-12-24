function nativeSchedule(e, id, a, cost, b, arr, w) {
  let buf = new Int32Array(W.memory.buffer, W.schedule_ptr(), 24);
  b.forEach((x, i) => buf.set([x, arr[i] || 0, w[i] || 1], i * 3));
  let n = W.schedule(id, b.length, a, cost),
    busy = 0;
  let out = new Int32Array(W.memory.buffer, W.schedule_ptr() + 256, 51 * n);
  for (let t = 0; t < n; t++) {
    let row = out.subarray(51 * t, 51 * t + 51),
      active = [],
      starts = [],
      ends = [],
      waits = [];
    let state = b.map((v, i) => {
      let [left, wait, start, end, ready, level] = row.subarray(
          3 + i * 6,
          9 + i * 6,
        ),
        arrival = min(60, arr[i] || 0),
        on = row[0] & (1 << i);
      if (on) active.push(i);
      if (start >= 0) starts.push(start - arrival);
      if (end >= 0) ends.push(end - arrival);
      waits.push(wait);
      return [
        "P" + (i + 1),
        arrival,
        v,
        left,
        wait,
        start < 0 ? "–" : start,
        end < 0 ? "–" : end,
        !left
          ? "Done"
          : on
            ? "Running"
            : arrival > t
              ? "New"
              : ready > t + 1
                ? "I/O"
                : "Ready",
        level,
      ].join("|");
    });
    busy += active.length;
    let msg =
      row[1] === 1
        ? "Switch to P" + (row[2] + 1)
        : !active.length
          ? "CPU idle while waiting for work"
          : active
              .map(
                (i) =>
                  "P" +
                  (i + 1) +
                  (!row[3 + 6 * i]
                    ? " finishes"
                    : row[1] === 2
                      ? " used its time slice"
                      : row[1] === 3
                        ? " starts I/O"
                        : " runs for one tick"),
              )
              .join(" · ");
    e(
      msg,
      [
        t + 1,
        avg(waits),
        avg(starts),
        avg(ends),
        pct(busy, (t + 1) * (id === 9 ? 2 : 1)),
      ],
      state,
      active,
    );
  }
}
function nativePages(a, k, p, visit) {
  let mem = new Int32Array(
    W.memory.buffer,
    W.schedule_ptr(),
    128 + a.length * 68,
  );
  mem.set(a);
  W.replacement(a.length, k, p);
  a.forEach((v, i) => {
    let r = mem.subarray(128 + i * 68, 196 + i * 68);
    visit(
      v,
      i,
      !!r[0],
      r[1],
      Array.from(r.slice(4, 4 + k)).filter((x) => x >= 0),
      r[0] || r[2] < 0 ? undefined : r[2],
    );
  });
}
