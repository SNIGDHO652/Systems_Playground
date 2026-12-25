package main

import (
	"cmp"
	"slices"
)

func (r *Model) distributed() {
	id, x, y, z, w := r.args()
	e, d := r.e, r.detail
	switch id {
	case 171:
		a := [][]int{{}}
		for _, v := range seq(r.P[1]) {
			j := 0
			for j < len(a)-1 && a[j][len(a[j])-1] < v {
				j++
			}
			a[j] = append(a[j], v)
			slices.Sort(a[j])
			if len(a[j]) > x {
				k := div(len(a[j]), 2)
				a = slices.Insert(a, j+1, a[j][k:])
				a[j] = a[j][:k:k]
			}
			for _, v := range a {
				d(v)
			}
			e("Insert "+str(v), len(a), len(a)-1, len(a)-1)
		}
	case 172:
		a := make([][]int, x)
		for _, v := range seq(r.P[1]) {
			j := v % x
			w += B(len(a[j]) > 0)
			a[j] = append(a[j], v)
			for _, v := range a {
				d(v)
			}
			e(sprint("Key %d hashes to %d", v, j), len(a[j]), w)
		}
	case 173:
		for i := 1; i <= x; i++ {
			r.sweep(i, i+div(i, z-2)*y, choose(min(i, y) <= z-2, i+y, 3*(i+y)), i+y)
		}
	case 174:
		for i := 1; i <= x; i++ {
			a := 3 + div(i*y*z, 100)
			d(choose(a < y, "Index", "Scan"))
			r.sweep(i, y, a)
		}
	case 175:
		a := seq(r.P[2])
		for i, v := range pages(a, x, y+1) {
			r.list(v.slots)
			e("Page "+str(a[i]), v.faults, pct(i+1-v.faults, i+1))
		}
	case 176:
		for i, v := range []int{y, choose(x == 2, z, y), choose(x == 1, y, z)} {
			e([]string{"Begin T1", "T2 writes", "T2 commits"}[i], v, v != y)
		}
	case 177:
		e("T1 locks A", 1, 0, 0)
		e(choose(x > 0, "T2 waits on A", "T2 locks B"), 2-x, x, 0)
		e(choose(x > 0, "T1 acquires B", "Cycle detected"), 2, 2-x, 0)
		e("Release at tick "+str(y), 0, 0, 1-x)
	case 178:
		for i := range 18 {
			e(choose(i == x, "Snapshot starts", "Tick "+str(i)), i/y, min(i, x)/y, 1+i/y-min(i, x)/y)
		}
	case 179:
		for i := range x {
			e([]string{"Log update", "Flush WAL", "Durable commit", "Write page"}[i], choose(i == 3, y, 1), i >= 2, choose(i >= 2, y, 1))
		}
	case 180:
		var a []int
		for i := range 64 {
			if (i+1)%x == 0 {
				a = append(a, x)
				w += x
				if len(a) >= choose(y > 0, z, 2) {
					w += sum(a)
					a = []int{sum(a)}
				}
			}
			r.list(a)
			e("Insert "+str(i), len(a), w, ratio(w, i+1))
		}
	case 181:
		for i := 1; i <= x; i++ {
			r.sweep(i, i%z*y, 2*(i%z)*y)
		}
	case 182, 183:
		for i := range x + y {
			a, b, c := min(i+1, y), i+1, max(0, i-x+1)
			if id == 182 {
				d("A "+str(a), "B "+str(b))
			} else {
				d(sprint("A [%d,0]", a), sprint("B [%d,%d]", c, b))
			}
			e(choose(i >= x, "B receives event "+str(c), "A sends event "+str(a)), a, b, c)
		}
	case 184:
		type point struct {
			v float64
			n int
		}
		var ring []point
		var last [256]int
		for i := range x + 1 {
			for range y {
				ring = append(ring, point{r.random(), i})
			}
			slices.SortFunc(ring, func(a, b point) int { return cmp.Compare(a.v, b.v) })
			load := make([]int, i+1)
			m, j := 0, 0
			for k := range 256 {
				for j < len(ring) && ring[j].v < f(k)/256 {
					j++
				}
				n := ring[j%len(ring)].n
				load[n]++
				m += B(i == 0 || last[k] != n)
				last[k] = n
			}
			r.list(load)
			e("Add node "+str(i), i+1, pct(m, 256), high(load))
		}
	case 185:
		for i := range 24 {
			a, b := i/y+1, 0
			if i >= x {
				b = (i-x)/y + 1
			}
			w += B(a != b)
			e("Follower read", a, b, w)
		}
	case 186:
		for i := 1; i <= x; i++ {
			m := max(y, z)
			r.sweep(i, i >= m, choose(i < m, 0, max(0, y+z-i)), max(0, i-m))
		}
	case 187:
		a, m := max(1, x-z), x/2+1
		for i := 1; i <= 12; i++ {
			q := series(a, func(int) int { return int(r.random() * f(y)) })
			v, n := slices.Min(q), 0
			for _, t := range q {
				d("Timeout " + str(t))
				n += B(v == t)
			}
			b := div(a, n)
			e(choose(b >= m, "Leader elected", "Election unresolved"), i, b, m)
			if b >= m {
				break
			}
		}
	case 188:
		for i := range min(y+1, x) {
			for j := range x {
				d(choose(j <= i, "Log +1", "Old"))
			}
			e(choose(i == 0, "Leader appends", "Follower acknowledges"), i+1, x/2+1, i+1 > x/2)
		}
	case 189:
		for i := range x {
			e(sprint("Participant %d prepares", i), i+1, 0, 0)
		}
		for i := range y * z {
			e("Waiting for decision", x, 0, i+1)
		}
		e("Commit all", 0, x, y*z)
	case 190:
		e("Concurrent local increments", x, y, abs(x-y))
		for range z + 1 {
			d(x, y)
			e("B merges by component maximum", x, x+y, y)
		}
		e("A receives merged vector", x+y, x+y, 0)
	}
}
