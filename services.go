package main

import (
	"maps"
	"math"
	"slices"
)

func (r *Model) services() {
	id, x, y, z, w := r.args()
	e, d := r.e, r.detail
	switch id {
	case 141:
		a := seq(r.P[1])
		var q []int
		for i := 0; i < len(a); i += 2 {
			u, v := a[i]%x, at(a, i+1)%x
			if !slices.Contains(q, u) {
				q = append(q, u)
			}
			hit := slices.Contains(q, v)
			z += B(!hit)
			w += choose(hit, B(u != v), x-1)
			r.list(q)
			e(sprint("%d → %d %s", u, v, choose(hit, "known", "flood")), len(q), w, z)
		}
	case 142, 150:
		a := map[int]int{}
		for i, v := range seq(r.P[1]) {
			hit := a[v] > i
			if hit {
				w++
			} else {
				a[v] = i + x
			}
			for _, k := range slices.Sorted(maps.Keys(a)) {
				if a[k] > i {
					d(sprint("%d expires %d", k, a[k]))
				}
			}
			e(choose(id == 142, "ARP ", "DNS ")+str(v)+choose(hit, " cached", " resolve"), i+1, w, i+1-w)
		}
	case 143:
		w = 24
		for _, v := range []int{24, 25, z} {
			hit := x>>(32-v) == y>>(32-v)
			if hit {
				w = max(w, v)
			}
			d(bin(x, 8), bin(y, 8))
			e("Check /"+str(v), v, hit, w)
		}
	case 144, 146, 147:
		d("A–B", choose(w > 0, "Down", "A–C"))
		e("A advertises direct links", x, z*(1-w), x+z*(1-w))
		if w > 0 {
			z = 999
		}
		b, c := min(x, z+y), min(z, x+y)
		d(choose(b < x, "A–C–B", "A–B"), choose(c < z, "A–B–C", "A–C"))
		e(map[int]string{144: "Block redundant path", 146: "Exchange neighbor distances", 147: "Relax nearest links"}[id], b, c, b+c)
	case 145:
		for i := 1; i <= min(x, y); i++ {
			e(choose(i == x, "Expired", choose(i == y, "Delivered", "Forward")), x-i, i, i == y && x > y)
		}
	case 148:
		a := make([]int, x)
		for i, v := range seq(r.P[1]) {
			j := int(r.random() * f(x))
			a[j] += v
			r.list(a)
			e(sprint("Flow %d uses path %d", i, j), high(a), ratio(sum(a), x))
		}
	case 149:
		q := map[int][2]int{}
		for i, v := range seq(r.P[1]) {
			for k, a := range q {
				if a[0]+x <= i {
					delete(q, k)
				}
			}
			p := q[v][1]
			if p == 0 {
				w++
				p = 4000 + w
			}
			q[v] = [2]int{i, p}
			for _, k := range slices.Sorted(maps.Keys(q)) {
				d(sprint("%d → %d", k, q[k][1]))
			}
			e("Client "+str(v), len(q), w)
		}
	case 151:
		for i := 1; i <= x; i++ {
			a, b := 8.192*f(i)/f(y), f(z)/200
			r.sweep(i, a, b, a+b)
		}
	case 152:
		for i := 1; i <= x; i++ {
			v := min(f(z), ratio(12*i, y))
			r.sweep(i, v, 100*v/f(z))
		}
	case 153:
		z %= y
		for i := range y {
			e("Send "+str(i), min(z, i+1), 0)
		}
		for i := range choose(x == 1, 1, y-z) {
			e("Resend "+str(z+i), choose(x == 1, y, z+i+1), i+1)
		}
	case 154:
		a := []string{"SYN", "SYN ACK", "ACK"}
		a = append(a, choose(x == 2, []string{"Both FIN", "Both ACK"}, []string{choose(x == 1, "Server FIN", "Client FIN"), "ACK", "Peer FIN", "ACK"})...)
		for i, v := range a {
			e(v, i+1+B(x == 2)*max(0, i-2), f((i+1)*y)/2)
		}
	case 155:
		q := 0
		for range 16 {
			w += B(q+y > x)
			q = max(0, min(q+y, x)-z)
			e("Advertise "+str(x-q), x-q, q, w)
		}
	case 156:
		w = 1
		for i := 1; i <= 40; i++ {
			loss := i%x == 0
			msg := choose(loss, "Fast recovery", choose(w < y, "Slow start", "Congestion avoidance"))
			if loss {
				y = max(2, w/2)
				w = y
				z++
			} else {
				w += choose(w < y, w, 1)
			}
			e(msg, w, y, z)
		}
	case 157:
		a := seq(r.P[0])
		t := f(a[0])
		dev := t / 2
		for i, v := range a {
			if i > 0 {
				w += B(f(v) > t+4*dev)
				dev = .75*dev + .25*math.Abs(f(v)-t)
				t += (f(v) - t) * f(y) / 100
			}
			e(sprint("RTT %d ms", v), t, t+4*dev, w)
		}
	case 158:
		q := 0
		for range 32 {
			q += y
			w += max(0, q-x)
			q = max(0, min(q, x)-z)
			e("Drain queue", q, ratio(q, z), w)
		}
	case 159:
		q, a, b := choose(x == 1, 0, y), 0, 0
		for _, v := range seq(r.P[3]) {
			if x == 1 {
				b += max(q+v-y, 0)
				q = min(y, q+v)
				a += min(q, z)
				q = max(q-z, 0)
			} else {
				q = min(y, q+z)
				b += max(0, v-q)
				a += min(v, q)
				q = max(q-v, 0)
			}
			e("Receive "+str(v), q, a, b)
		}
	case 160:
		for i := 0; y+z > 0; i++ {
			a := y > 0 && (z == 0 || x == 0 || i%2 == 0)
			if a {
				y--
			} else {
				z--
			}
			if z == 0 && w == 0 {
				w = i + 1
			}
			e(choose(a, "Serve A", "Serve B"), y, z, w)
		}
	case 161, 162, 164, 212:
		q := make([]int, choose(id == 212, 1, choose(id == 164, min(x, y), x)))
		var a []int
		for i := 0; i < 60; {
			t, k, j := i*z, 1, slices.Index(q, slices.Min(q))
			cost, delay := y, 0
			switch id {
			case 212:
				k = min(x, y/z+1, 60-i)
				delay = choose(k == x, (k-1)*z, y)
				cost = 4 + k
			case 162:
				if y == 0 {
					j = i % x
				} else if y == 2 {
					j = max(0, i%(x+1)-1)
				}
				cost = choose(j == 0, 3, 6)
			case 164:
				cost = 12
			}
			q[j] = max(q[j], t+delay) + cost
			for h := range k {
				a = append(a, q[j]-t-h*z)
			}
			i += k
			b := slices.Clone(a)
			slices.Sort(b)
			r.list(q)
			e(sprint("Assign %d to worker %d", k, j), ratio(sum(a), i), b[div(95*i, 100)-1], pct(i, high(q)))
		}
	case 163:
		a := seq(r.P[3])
		slices.Sort(a)
		var q []int
		w = 0
		for i, v := range a {
			q = slices.DeleteFunc(q, func(t int) bool { return choose(z > 0, v-t >= x, v/x != t/x) })
			ok := len(q) < y
			if ok {
				q = append(q, v)
				w++
			}
			r.list(q)
			e(choose(ok, "Allow at ", "Reject at ")+str(v), w, i+1-w)
		}
	case 165:
		q := []int{}
		t := map[int]int{}
		for i, v := range seq(r.P[2]) {
			if t[v] <= i || !slices.Contains(q, v) {
				t[v] = i + y
				w++
			}
			q = slices.DeleteFunc(q, func(k int) bool { return t[k] <= i || k == v })
			q = append([]int{v}, q...)
			q = q[:min(len(q), x)]
			r.list(q)
			e("Get key "+str(v), w, i+1-w)
		}
	case 166:
		for i := 1; i <= x; i++ {
			r.sweep(i, choose(y == 1, i, 1), (1-y)*(i-1))
		}
	case 167:
		a := make([]int, x)
		q := map[int]int{}
		for j := range y + 1 {
			for i := range a {
				if j > 0 {
					a[i] += []int{1, 1 << j, int(r.random()*math.Exp2(f(j))) + 1}[z]
				}
				q[a[i]]++
				w = max(w, q[a[i]])
			}
			r.list(a)
			e("Attempt "+str(j+1), x*(j+1), w)
		}
	case 168:
		fail, b, t, a := 0, 0, 0, 0
		for i := range 36 {
			m := "Closed"
			if i < t {
				b++
				m = "Open"
			} else {
				if a >= x {
					m = "Half-open"
				}
				if i < z {
					fail++
					a++
					if a >= x {
						t = i + y + 1
					}
				} else {
					a = 0
				}
			}
			e(m, fail, b, i+1-b-fail)
		}
	case 169:
		a, l := 0, 0
		for range 24 {
			a += z
			l += max(a-x, 0)
			a = max(0, min(x, a)-w)
			e("Apply capacity limit", a, (1-y)*l, y*l)
		}
	case 170:
		for i := 1; i <= x; i++ {
			v := math.Pow(1-f(y)/100, f(i))
			r.sweep(i, 100*(1-v), choose(v >= .99, 20, z))
		}
	}
}
