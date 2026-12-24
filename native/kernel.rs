// Stateless integer kernels plus a bounded metric buffer shared with the worker.
#[no_mangle]
pub extern "C" fn sector(a: u32, b: u32) -> u32 {
    a / b
}
#[no_mangle]
pub extern "C" fn bank(a: u32, b: u32) -> u32 {
    a % b
}
#[no_mangle]
pub extern "C" fn pop(a: u32) -> u32 {
    a.count_ones()
}
#[no_mangle]
pub extern "C" fn add(a: u32, b: u32) -> u32 {
    a.wrapping_add(b)
}
#[no_mangle]
pub extern "C" fn mul(a: u32, b: u32) -> u32 {
    a.wrapping_mul(b)
}
static mut BUFFER: [f64; 3003] = [0.; 3003];
#[no_mangle]
pub extern "C" fn ptr() -> *mut f64 {
    core::ptr::addr_of_mut!(BUFFER).cast()
}
#[no_mangle]
pub extern "C" fn stats(n: usize) {
    if n == 0 || n > 3000 {
        return;
    }
    let data = unsafe { core::slice::from_raw_parts_mut(ptr(), 3003) };
    let (mut lo, mut hi, mut total) = (data[0], data[0], 0.);
    for &v in &data[..n] {
        lo = lo.min(v);
        hi = hi.max(v);
        total += v;
    }
    data[n] = lo;
    data[n + 1] = total / n as f64;
    data[n + 2] = hi;
}
#[no_mangle]
pub extern "C" fn op(code: u32, x: f64, y: f64) -> f64 {
    match code {
        0 => x + y,
        1 => x - y,
        2 => x * y,
        3 => x / y,
        4 => x % y,
        5 => x.min(y),
        6 => x.max(y),
        7 => (x < y) as u8 as f64,
        8 => (x > y) as u8 as f64,
        9 => (x == y) as u8 as f64,
        10 => x.floor(),
        11 => x.ceil(),
        12 => x.abs(),
        _ => f64::NAN,
    }
}
// 8 processes × 3 inputs followed by fixed-width scheduling snapshots.
// Keep all memory in one arena so each simulation crosses the JS boundary once.
const STRIDE: usize = 51;
static mut SCHEDULE: [i32; 64 + STRIDE * 1400] = [0; 64 + STRIDE * 1400];
#[no_mangle]
pub extern "C" fn schedule_ptr() -> *mut i32 {
    core::ptr::addr_of_mut!(SCHEDULE).cast()
}
#[derive(Clone, Copy, Default)]
struct Job {
    arrival: i32,
    burst: i32,
    left: i32,
    weight: i32,
    start: i32,
    end: i32,
    ready: i32,
    wait: i32,
    slice: i32,
    level: i32,
    vr: f64,
    est: f64,
}
fn random(seed: &mut u32) -> f64 {
    *seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
    *seed as f64 / 4294967296.
}
#[no_mangle]
pub extern "C" fn schedule(id: i32, n: usize, a: i32, cost: i32) -> usize {
    if n == 0 || n > 8 {
        return 0;
    }
    let buf = unsafe { core::slice::from_raw_parts_mut(schedule_ptr(), 64 + STRIDE * 1400) };
    let mut arr = [Job::default(); 8];
    let jobs = &mut arr[..n];
    let mut seed = 12345;
    for (i, j) in jobs.iter_mut().enumerate() {
        j.burst = buf[i * 3].clamp(1, 30);
        j.left = j.burst;
        j.arrival = buf[3 * i + 1].clamp(0, 60);
        j.weight = buf[3 * i + 2].clamp(1, 999) * if id == 8 && i == 0 { a } else { 1 };
        j.start = -1;
        j.end = -1;
        j.ready = j.arrival;
        j.est = j.burst as f64 * (1. + (random(&mut seed) * 2. - 1.) * a as f64 / 100.);
    }
    seed = a as u32;
    let (mut queue, mut last, mut switch, mut dispatch, mut rotate) =
        (Vec::<usize>::new(), None, 0, None, None);
    for t in 0..1400i32 {
        for (i, j) in jobs.iter_mut().enumerate() {
            if j.ready == t {
                queue.push(i);
                j.ready = -1;
            }
        }
        if let Some(i) = rotate.take() {
            queue.push(i)
        }
        if id == 6 && t % a == 0 {
            for &i in &queue {
                jobs[i].level = 0;
                jobs[i].slice = 0
            }
        }
        let mut mask = 0;
        let mut event = 0;
        if !queue.is_empty() {
            if dispatch.is_none() {
                let score = |ix: &usize| {
                    let j = &jobs[*ix];
                    match id {
                        3 => j.est,
                        4 => j.left as f64,
                        5 => (j.weight - if a > 0 { j.wait / a } else { 0 }) as f64,
                        6 => j.level as f64,
                        8 => j.vr,
                        _ => 0.,
                    }
                };
                queue.sort_by(|x, y| score(x).total_cmp(&score(y)));
                if id == 7 {
                    let mut draw = random(&mut seed)
                        * queue.iter().map(|i| jobs[*i].weight).sum::<i32>() as f64;
                    let k = queue
                        .iter()
                        .position(|i| {
                            draw -= jobs[*i].weight as f64;
                            draw < 0.
                        })
                        .unwrap_or(0);
                    queue[..=k].rotate_right(1);
                }
                dispatch = Some(queue[0]);
                if last.is_some() && last != dispatch {
                    switch = cost
                }
            }
            let first = dispatch.unwrap();
            if switch > 0 {
                switch -= 1;
                event = 1
            } else {
                mask = 1 << first;
                if id == 9 {
                    let second = queue
                        .iter()
                        .skip(1)
                        .find(|&&i| (first < 2) != (i < 2))
                        .or_else(|| if a == 0 { queue.get(1) } else { None });
                    if let Some(&i) = second {
                        mask |= 1 << i
                    }
                }
                for (i, j) in jobs.iter_mut().enumerate() {
                    if mask & (1 << i) == 0 {
                        continue;
                    }
                    if j.start < 0 {
                        j.start = t
                    }
                    j.left -= 1;
                    j.slice += 1;
                    j.vr += 1. / j.weight as f64;
                    if j.left == 0 {
                        j.end = t + 1
                    } else if id == 10 && j.slice == 2 {
                        j.ready = t + 1 + a;
                        j.slice = 0;
                        event = 3
                    } else if (id == 1 && j.slice >= a) || (id == 6 && j.slice >= 1 << j.level) {
                        rotate = Some(i);
                        j.slice = 0;
                        if id == 6 {
                            j.level = (j.level + 1).min(2)
                        }
                        event = 2;
                    }
                }
                last = dispatch.take();
            }
        } else {
            last = None
        }
        for &i in &queue {
            if mask & (1 << i) == 0 {
                jobs[i].wait += 1
            }
        }
        queue.retain(|&i| jobs[i].left > 0 && jobs[i].ready < 0 && Some(i) != rotate);
        let row = &mut buf[64 + (t as usize) * STRIDE..][..STRIDE];
        row[0] = mask;
        row[1] = event;
        row[2] = dispatch.map_or(-1, |i| i as i32);
        for (i, j) in jobs.iter().enumerate() {
            row[3 + 6 * i..9 + 6 * i]
                .copy_from_slice(&[j.left, j.wait, j.start, j.end, j.ready, j.level]);
        }
        if jobs.iter().all(|j| j.left == 0) {
            return t as usize + 1;
        }
    }
    0
}
#[no_mangle]
pub extern "C" fn replacement(n: usize, k: usize, p: u32) -> usize {
    if k == 0 || k > 64 || n > 128 {
        return 0;
    }
    let data = unsafe { core::slice::from_raw_parts_mut(schedule_ptr(), 64 + STRIDE * 1400) };
    let mut frames = [-1; 64];
    let mut refbit = [false; 64];
    let mut stamp = [0; 64];
    let mut hand = 0;
    let mut faults = 0;
    for i in 0..n {
        let v = data[i];
        let hit = frames[..k].iter().position(|&x| x == v);
        let j = hit.unwrap_or_else(|| {
            faults += 1;
            if let Some(slot) = frames[..k].iter().position(|x| *x < 0) {
                return slot;
            }
            if p == 2 {
                while refbit[hand] {
                    refbit[hand] = false;
                    hand = (hand + 1) % k
                }
                let old = hand;
                hand = (hand + 1) % k;
                return old;
            }
            if p == 3 {
                return (0..k)
                    .rev()
                    .max_by_key(|&j| {
                        data[i + 1..n]
                            .iter()
                            .position(|&x| x == frames[j])
                            .unwrap_or(n)
                    })
                    .unwrap();
            }
            (0..k).min_by_key(|&j| stamp[j]).unwrap()
        });
        let row = &mut data[128 + 68 * i..][..68];
        row[0] = hit.is_some() as i32;
        row[1] = faults;
        row[2] = frames[j];
        row[3] = k as i32;
        frames[j] = v;
        refbit[j] = true;
        if hit.is_none() || p == 1 {
            stamp[j] = i
        }
        row[4..4 + k].copy_from_slice(&frames[..k]);
    }
    n
}
