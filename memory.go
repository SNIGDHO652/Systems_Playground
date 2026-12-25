package main

import (
	"slices"
	"strings"
)

func (r *Model) schedule() {
	id, x, y, _, _ := r.args()
	cost := 0
	j := 1
	if id == 1 {
		cost = y
		j = 2
	} else if id == 2 || id == 4 {
		cost = x
	}
	burst, arr := seq(r.P[j]), seq(r.P[j+1])
	var w []int
	if len(r.P) > j+2 {
		w = seq(r.P[j+2])
	}
	n := min(8, len(burst))
	buf := rustBuffer(24)
	for i := range n {
		burst[i] = clip(burst[i], 1, 30)
		buf.SetIndex(i*3, burst[i])
		buf.SetIndex(i*3+1, at(arr, i))
		buf.SetIndex(i*3+2, max(1, at(w, i)))
	}
	count := rust.Call("schedule", id, n, x, cost).Int()
	size := 64 + 51*count
	data := intsFromJS(rustBuffer(size), size)
	busy := 0
	for t := range count {
		row := data[64+t*51:]
		wait, resp, started, total, done := 0, 0, 0, 0, 0
		var msg []string
		for i := range n {
			a := row[3+i*6:]
			arrival := min(60, at(arr, i))
			wait += a[1]
			status := "Ready"
			start, end := "–", "–"
			if a[2] >= 0 {
				started++
				resp += a[2] - arrival
				start = str(a[2])
			}
			if a[3] >= 0 {
				done++
				total += a[3] - arrival
				end = str(a[3])
			}
			on := row[0]&(1<<i) != 0
			if on {
				busy++
				r.lanes = append(r.lanes, i)
				action := "runs for one tick"
				if a[0] == 0 {
					action = "finishes"
				} else if row[1] == 2 {
					action = "uses its time slice"
				} else if row[1] == 3 {
					action = "starts I/O"
				}
				msg = append(msg, sprint("P%d %s", i+1, action))
			}
			switch {
			case a[0] == 0:
				status = "Done"
			case on:
				status = "Running"
			case arrival > t:
				status = "New"
			case a[4] > t+1:
				status = "I/O"
			}
			r.detail(sprint("P%d|%d|%d|%d|%d|%s|%s|%s|%d", i+1, arrival, burst[i], a[0], a[1], start, end, status, a[5]))
		}
		if row[1] == 1 {
			msg = []string{sprint("Switch to P%d", row[2]+1)}
		} else if len(msg) == 0 {
			msg = []string{"CPU idle while waiting for work"}
		}
		r.e(strings.Join(msg, " · "), t+1, ratio(wait, n), ratio(resp, started), ratio(total, done), pct(busy, (t+1)*(1+B(id == 9))))
	}
}

type page struct {
	hit         bool
	faults, old int
	slots       []int
}

func pages(a []int, k, p int) []page {
	size := 128 + 68*len(a)
	buf := rustBuffer(size)
	for i, x := range a {
		buf.SetIndex(i, x)
	}
	rust.Call("replacement", len(a), k, p)
	data := intsFromJS(buf, size)
	out := make([]page, len(a))
	for i := range a {
		row := data[128+68*i:]
		q := page{hit: row[0] != 0, faults: row[1], old: row[2]}
		for _, v := range row[4 : 4+k] {
			if v >= 0 {
				q.slots = append(q.slots, v)
			}
		}
		out[i] = q
	}
	return out
}
func (r *Model) memory() {
	id, x, y, z, _ := r.args()
	p, e, d := r.P, r.e, r.detail
	switch id {
	case 11:
		v, o := x>>y, x%(1<<y)
		d(bin(v, 16-y), bin(o, y))
		e("Split virtual address", v, o, 0)
		d("Frame " + str(z))
		e("Look up page "+str(v), v, o, 0)
		d(bin(z, 6), bin(o, y))
		e("Append offset", v, o, (z<<y)+o)
	case 12:
		var leaf []int
		for i := range x {
			v := i * y / 128
			if !slices.Contains(leaf, v) {
				leaf = append(leaf, v)
			}
			r.list(leaf)
			e("Map page "+str(i*y), i+1, len(leaf), 1024*(1+len(leaf)))
		}
	case 13, 14, 15, 16, 17:
		var a []int
		policy := 1
		switch id {
		case 13:
			a = series(48, func(i int) int { return i * y % 8192 / 256 })
		case 17:
			a = series(80, func(i int) int { return i % (y * z) })
		case 15:
			policy = 0
			a = seq(p[1])
		default:
			a = seq(p[2])
			if id == 14 {
				policy = y
			}
		}
		var alt []page
		if id == 15 {
			alt = pages(a, x+1, 0)
		}
		for i, v := range pages(a, x, policy) {
			s := sprint("%s %d · %s", choose(id == 13, "VPN", "Page"), a[i], choose(v.hit, "hit", "miss"))
			if !v.hit && v.old >= 0 {
				s += " · evict " + str(v.old)
			}
			if id == 15 {
				d("A "+str(v.slots), "B "+str(alt[i].slots))
				e(s, v.faults, alt[i].faults, alt[i].faults-v.faults)
				continue
			}
			r.list(v.slots)
			h := i + 1 - v.faults
			rate := pct(h, i+1)
			k := f(h)
			if id == 16 {
				k = .1 + ratio(y*v.faults, i+1)
			}
			if id == 17 {
				k = ratio(1000*v.faults, i+1)
			}
			e(s, v.faults, rate, k)
		}
	case 18:
		a := series(8, func(i int) int { return x + 1 })
		for i := range x * y {
			a[i%y]--
			s := 0
			for j, n := range a {
				s += B(n > 1)
				d(sprint("P%d × %d", j, n))
			}
			e(sprint("Child %d writes page %d", i/y+1, i%y), i+1, i+9, s)
		}
	case 19:
		for i := 1; i <= 16; i++ {
			a := div(i*y, 16)
			d("Tail " + str(a%x))
			e(sprint("Allocate %d KiB", a), div(a, x), div(a, x)*x-a, x*z)
		}
	case 20:
		for i := 1; i < x; i++ {
			for j := range x {
				d(choose(j <= i, "Invalid", "Cached"))
			}
			e(sprint("Core %d invalidates translation", i), x-1-i, i, y*choose(z == 1, i, 1))
		}
	default:
		r.cache()
	}
}
func (r *Model) cache() {
	id, x, y, z, _ := r.args()
	p := r.P
	var a []int
	sets, k, line := 1, 4, 1
	switch id {
	case 21:
		sets, k, line, a = x, y, z, seq(p[3])
	case 22:
		k, a = x, seq(p[2])
	case 23:
		line = y
		a = series(48, func(i int) int { return i * x })
	case 24:
		k = y
		a = series(48, func(i int) int { return i % (x + 1) })
	case 25:
		sets, k, line = z, 1, 4
		a = series(y*y, func(i int) int { return choose(x == 0, i, i%y*y+i/y) })
	case 26:
		k, line = z, 4
		for I := 0; I < y; I += x {
			for J := 0; J < y; J += x {
				for K := 0; K < y; K += x {
					for i := I; i < min(I+x, y); i++ {
						for j := J; j < min(J+x, y); j++ {
							for h := K; h < min(K+x, y); h++ {
								a = append(a, i*y+h, y*y+h*y+j, 2*y*y+i*y+j)
							}
						}
					}
				}
			}
		}
	case 27:
		k, a = z, seq(p[3])
	case 28:
		sets, k, a = x, y, seq(p[2])
	case 29:
		k, a = x, seq(p[2])
	case 30:
		k = z
		a = series(48, func(i int) int { return i * y })
	}
	q := make([][]int, sets)
	var shadow []int
	seen, pref := map[int]bool{}, map[int]bool{}
	miss, cold, conf, bytes, use, fills, second := 0, 0, 0, 0, 0, 0, 0
	for i, v := range a {
		b := v / line
		j := b % sets
		t := q[j]
		h := slices.Contains(t, b)
		sh := slices.Contains(shadow, b)
		if !h {
			miss++
			if !seen[b] {
				cold++
			} else if sh {
				conf++
			}
			second += B(sh)
		}
		if pref[b] && h {
			use++
		}
		delete(pref, b)
		if id == 27 && (x == 1 || !h && y == 1) {
			bytes += 4
		}
		seen[b] = true
		if ix := slices.Index(shadow, b); ix >= 0 {
			shadow = slices.Delete(shadow, ix, ix+1)
		}
		shadow = append([]int{b}, shadow...)
		shadow = shadow[:min(len(shadow), choose(id == 29, x+y, k*sets))]
		insert := func(val int) {
			n := slices.Index(t, val)
			if n >= 0 {
				if id == 22 && y != 0 {
					return
				}
				t = slices.Delete(t, n, n+1)
			} else {
				fills++
				if len(t) == k {
					ev := k - 1
					if id == 22 && y == 2 {
						ev = int(r.random() * f(k))
					}
					delete(pref, t[ev])
					t = slices.Delete(t, ev, ev+1)
					if id == 27 && x == 0 {
						bytes += 4
					}
				}
			}
			t = append([]int{val}, t...)
		}
		if !(id == 27 && !h && y == 1) {
			insert(b)
		}
		if id == 30 && x > 0 && !slices.Contains(t, b+x) {
			insert(b + x)
			pref[b+x] = true
		}
		q[j] = t
		for l, v := range q {
			r.detail(sprint("Set %d  %v", l, v))
		}
		note := sprint("%s %d · block %d · %s", choose(id == 27, "Write", "Access"), v, b, choose(h, "hit", choose(id == 29 && sh, "L2 hit", "miss")))
		hits := i + 1 - miss
		switch id {
		case 28:
			r.e(note, cold, conf, miss-cold-conf)
		case 29:
			r.e(note, hits, second, ratio(hits+8*second+90*(miss-second), i+1))
		default:
			val := f(fills)
			switch id {
			case 23:
				val = pct(i+1, miss*line)
			case 27:
				val = f(bytes)
			case 30:
				val = f(use)
			}
			r.e(note, miss, pct(hits, i+1), val)
		}
	}
}
