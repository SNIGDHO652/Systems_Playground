package main

func (r *Model) parallel() {
	id, x, y, z, w := r.args()
	e, d := r.e, r.detail
	switch id {
	case 31:
		var a [2]int
		for _, i := range choose(x == 0, []int{0, 3, 1, 4, 2, 5}, []int{0, 1, 2, 3, 4, 5}) {
			j := i / 3
			switch i % 3 {
			case 0:
				a[j] = y
			case 1:
				a[j]++
			case 2:
				y = a[j]
			}
			d("Shared "+str(y), "A "+str(a[0]), "B "+str(a[1]))
			e(sprint("Thread %c · %s", 'A'+j, []string{"load", "increment", "store"}[i%3]), y, a[0], a[1])
		}
	case 32, 40:
		total := 0
		for i := range x {
			t := i * (y + z*w)
			total += t
			for j := range x {
				d(choose(j < i, "Done", choose(j == i, "Owner", choose(z == 1, "Sleep", "Spin"))))
			}
			e(sprint("Thread %d owns mutex", i), t, ratio(total, i+1), (1-z)*total)
		}
	case 33:
		q, b, c := 0, 0, 0
		for range 18 {
			q += x
			b += max(0, q-z)
			q = min(q, z)
			n := min(q, y)
			q -= n
			c += n
			for j := range z {
				d(choose(j < q, "Full", "Free"))
			}
			e(sprint("Consume %d items", n), q, b, c)
		}
	case 34:
		for i := range y + 1 {
			e(choose(i == y, "Producer signals", choose(x == 1, "Recheck and sleep", "Read empty queue")), i == y, (1-x)*min(i+1, y), i == y)
		}
	case 35:
		w = choose(x > 0, z, y+z-1)
		for t := range y + z + 4 {
			a := 0
			for j := range y {
				v := choose(j == 0 || x == 0, j, max(w+2, j))
				a += B(v <= t && v+z > t)
			}
			wr := t >= w && t < w+2
			e(choose(wr, "Writer holds lock", "Readers scheduled"), a, max(0, min(t, w)-1), wr)
		}
	case 36, 37:
		locks := func(n int) {
			for i := range x {
				d(choose(i < n, "T"+str(i), "Free"))
			}
		}
		for i := range x {
			n := min(i+1, x-y)
			locks(n)
			e(sprint("T%d requests lock %d", i, choose(n <= i, 0, i)), n, n <= i, 0)
		}
		if y == 0 {
			for i := range x {
				d(sprint("T%d waits on T%d", i, (i+1)%x))
			}
			e("Cycle detected", x, x, 0)
		} else {
			for i := x - 2; i >= -1; i-- {
				locks(i)
				e(sprint("T%d releases both locks", choose(i < 0, x-1, i)), max(0, i), i+1, x-i-1)
			}
		}
	case 38:
		a, b := seq(r.P[1]), seq(r.P[2])
		q := series(len(a), func(i int) int { return max(0, at(b, i)-a[i]) })
		for i := range a {
			j := -1
			for k, v := range q {
				if v >= 0 && v <= x {
					j = k
					break
				}
			}
			if j < 0 {
				r.list(q)
				e("No safe sequence", x, i, len(a)-i)
				break
			}
			x += a[j]
			q[j] = -1
			for _, v := range q {
				d(choose(v < 0, "Done", "Need "+str(v)))
			}
			e(sprint("P%d can finish", j), x, i+1, len(a)-i-1)
		}
	case 39:
		for y+z > 0 {
			low := z > 0 && (x > 0 || y == 0)
			w += B(z > 0)
			if low {
				z--
			} else {
				y--
			}
			d(choose(z > 0, "High waits", "High released"))
			e(choose(low, "Lock owner runs", "Medium task runs"), w, z, y)
		}
	case 41:
		for i := range div(z, x) * div(z, y) {
			a, b := i%div(z, x)*x, i/div(z, x)*y
			w += min(z-a, x) * min(z-b, y)
			t := (i + 1) * x * y
			d(sprint("X %d…%d", a, a+x-1), sprint("Y %d…%d", b, b+y-1))
			e(sprint("Block origin (%d, %d)", a, b), t, w, t-w)
		}
	case 42:
		for i := range div(x*y, 32) {
			a := min(32, x*y-i*32)
			for j := range a {
				d(sprint("%d,%d", (32*i+j)%x, (32*i+j)/x))
			}
			e("Warp "+str(i), i, a, 32-a)
		}
	case 43:
		k := 0
		for _, v := range []bool{true, false} {
			a := choose(v, x, 32-x)
			if a == 0 {
				continue
			}
			for range choose(v, y, z) {
				w += a
				k++
				for l := range 32 {
					d(choose((l < x) == v, "L"+str(l), "–"))
				}
				e(sprint("Execute %t path", v), a, 32-a, pct(w, 32*k))
			}
		}
	case 44, 45:
		a := make([]int, 130)
		for i := range 32 {
			word := choose(id == 44, i*x+y, i*(x+y))
			idx := choose(id == 44, word/8, word%32)
			if len(r.gpu) == 32 {
				if idx != r.gpu[i] {
					panic("GPU mapping mismatch")
				}
				idx = r.gpu[i]
			}
			a[idx]++
			n := 0
			for j, v := range a {
				if v > 0 {
					n++
					d(sprint("%d × %d", j, v))
				}
			}
			msg := sprint("Lane %d · word %d · %s %d", i, word, choose(id == 44, "sector", "bank"), idx)
			if id == 44 {
				e(msg, n, 4*(i+1), pct(i+1, 8*n))
			} else {
				e(msg, n, high(a), i+1)
			}
		}
	case 46:
		n := 32
		for i, k := range []int{64 / x, 65536 / (32 * x * y), 96 / z} {
			n = min(n, k)
			d("Block cap " + str(k))
			e("Apply "+[]string{"warp", "register", "shared memory"}[i]+" limit", n, n*x, pct(n*x, 64))
		}
	case 47:
		a := seq(r.P[0])
		n := len(a)
		for {
			h := div(len(a), 2)
			a = series(h, func(i int) int {
				if y == 1 {
					return a[i] + at(a, i+h)
				}
				return a[2*i] + at(a, 2*i+1)
			})
			r.list(a)
			e("Combine partial sums", h, n-h, high(a))
			if h == 1 {
				break
			}
		}
	case 48:
		for i := 1; i <= x; i++ {
			k := div(y, i)
			d(sprint("Tile %d × %d", i, i))
			r.sweep(i, 8*y*y*k, 8*i*i, k*k)
		}
	case 49:
		a := make([]int, x)
		for t := range 48 {
			j := -1
			for i, v := range a {
				if v <= t {
					j = i
					break
				}
			}
			if j < 0 {
				w++
			} else {
				a[j] = t + y
			}
			for _, v := range a {
				d(max(0, v-t))
			}
			e(choose(j < 0, "No warp ready", sprint("Warp %d issues", j)), t+1-w, w, pct(t+1-w, t+1))
		}
	case 50:
		a, b, c := 0, 0, 0
		q := make([]int, y)
		for i := range x {
			a = max(a, q[i%y]) + z
			b = max(a, b) + w
			c = max(c, b) + z
			q[i%y] = c
			r.list(q)
			e(sprint("Chunk %d on stream %d", i, i%y), a, b, c)
		}
	}
}
