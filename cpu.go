package main

import (
	"math"
	"regexp"
	"strings"
)

func log(n int) int { return int(math.Ceil(math.Log2(f(max(1, n))))) }
func clean(s, re, def string) string {
	v := regexp.MustCompile(re).ReplaceAllString(strings.ToUpper(s), "")
	if v == "" {
		return def
	}
	return v
}
func (r *Model) cpu() {
	id, x, y, z, w := r.args()
	e, d := r.e, r.detail
	switch id {
	case 51:
		for i := range 4 {
			a, b := i>>1, i%2
			o := []int{a & b, a | b, a ^ b}[x%3] ^ B(x > 2)
			d(a, b, "Out "+str(o))
			e(sprint("Stable after %d ns", y), a, b, o)
		}
	case 52:
		s, c := 0, 0
		for i := range 8 {
			v := (x >> i & 1) + (y >> i & 1) + c
			c = v >> 1
			s |= (v & 1) << i
			d(bin(s, 8), "Carry "+str(c))
			e("Bit "+str(i), s, c, choose(z == 1, 2*log(i+1)+2, 2*(i+1)))
		}
	case 53:
		v := []int{x + y, x - y, x & y, x | y, x ^ y}[z]
		a, b := int(int8(x)), int(int8(y))
		s := []int{a + b, a - b, 0, 0, 0}[z]
		d(bin(x, 8), bin(y, 8))
		e("Load operands", 0, 0, 0)
		d(bin(v, 8))
		e("Commit 8-bit result", v&255, v > 255 || v < 0, s < -128 || s > 127)
	case 54, 55:
		if id == 55 {
			x = int(int8(x))
		}
		for i := range 8 {
			a := y >> i & 1
			if id == 55 {
				a = (y << 1 >> i & 1) - a
			}
			w += B(a != 0)
			z += a * (x << i)
			d(bin(z, 16))
			e([]string{"Subtract", "Skip", "Add"}[1+a]+" at bit "+str(i), z, x<<i, w)
		}
	case 56:
		q, v := 0, 0
		for i := 7; i >= 0; i-- {
			v = 2*v + (x >> i & 1) + choose(v < 0, y, -y)
			w++
			q = q*2 + B(v >= 0)
			if v < 0 && (z == 0 || i == 0) {
				v += y
				w++
			}
			d(bin(q, 8), v)
			e("Process bit "+str(i), q, v, w)
		}
	case 57:
		a := realNum(r.P[1])
		for i := 1; i <= x; i++ {
			u := math.Exp2(math.Floor(math.Log2(a)) - f(i))
			n := []func(float64) float64{math.Round, math.Floor, math.Ceil}[z](a/u) * u
			d(sprint("%.8g", n))
			r.sweep(i, n, 1e6*math.Abs(a-n)/a, i)
		}
	case 58:
		a, b := clean(r.P[0], "[^01]", "0"), clean(r.P[1], "[^01]", "0")
		for i := range a {
			k := min(i+1, len(b))
			for k > 0 && !strings.HasSuffix(a[:i+1], b[:k]) {
				k--
			}
			w += B(k == len(b))
			d(a[:i+1], b[:k])
			e("Read "+a[i:i+1], k, w)
		}
	case 59:
		for i := 1; i <= x; i++ {
			m := choose(i < y, y-i-z, i-y-w)
			d(choose(m < 0, "Unsafe", "Stable"))
			r.sweep(i, abs(y-i), m, m < 0)
		}
	case 60:
		a := seq(r.P[0])
		for i := range a {
			q := append(a[:i:i], sum(a[i:]))
			t := high(q) + y
			r.list(q)
			e(sprint("Partition after %d gates", i), i+1, t, 1000/math.Max(.01, f(t)))
		}
	case 61:
		for i, op := range []string{"ADD R0, " + str(y), "MOV R1, R0", "MUL R1, " + str(y), "SUB R0, 1"} {
			for j, stage := range []string{"Fetch", "Decode", "Execute"} {
				if j == 2 {
					switch i {
					case 0:
						x += y
					case 1:
						z = x
					case 2:
						z *= y
					case 3:
						x--
					}
				}
				d(op, stage)
				e(stage+" · "+op, 4*i, x, z)
			}
		}
	case 62:
		for i, v := range []int{x << 12, x<<12 | y<<8, x<<12 | y<<8 | z} {
			d(bin(v, 16))
			e("Encode "+[]string{"opcode", "register", "immediate"}[i], v, 4<<i)
		}
	case 63:
		s := 0
		for i, v := range []int{x, y * z, w} {
			s += v
			e([]string{"Base", "Scaled index", "Displacement"}[i], s, v)
		}
	case 64:
		for i := 1; i <= x; i++ {
			r.sweep(i, 5*i*z, (3*i+2*(i/y))*z, i/y)
		}
	case 65, 66, 67, 68, 69:
		depth := choose(id == 65, y, 5)
		for i := range x {
			b := []int{0, i % 2 * y * 2, B(i%(2+y) == y+1) * max(0, 1-y), B(i >= 3 && i%3 == 0) * (1 - y), B(i > 0 && i%4 == 0) * (y - 1)}[id-65]
			w += b
			t := i + 1 + w
			for j := range depth {
				d(sprint("S%d @ %d", j+1, t+j))
			}
			e(sprint("I%d retires after %d bubbles", i, b), t+depth-1, w, ratio(t+depth-1, i+1))
		}
	case 70:
		for i := 1; i <= x; i++ {
			a := div(z, i)
			b := max(0, 2*i-y) * a
			r.sweep(i, ratio(z+2*a+2*b, z), b, a)
		}
	case 71, 72:
		g := id == 72
		k := choose(g || x > 0, 3, 1)
		n := choose(g, 1<<x, 1)
		a := series(n, func(int) int { return k })
		for i, c := range clean(r.P[1], "[^TN]", "T") {
			v := c == 'T'
			j := (z ^ i%4) % n
			b := 2*a[j] > k
			w += B(b != v)
			if g || x != 2 {
				a[j] = clip(a[j]+2*B(v)-1, 0, k)
			}
			z = (2*z + B(v)) % n
			d("Index "+str(j), "History "+str(z), "State "+str(a[j]))
			e(sprint("Predicted %s · observed %c", choose(b, "T", "N"), c), w, pct(i+1-w, i+1), a[j])
		}
	case 73, 74:
		n := max(x, y)
		a := make(map[int]int)
		for i, v := range seq(r.P[B(id == 73)]) {
			j := v % n
			old, ok := a[j]
			if ok && old == v {
				z++
			} else if ok {
				w++
			}
			a[j] = choose(id == 73, v, n+i)
			for k := range n {
				if q, ok := a[k]; ok {
					d(choose(id == 73, sprint("%d → %d", k, q), sprint("R%d → P%d", k, q)))
				}
			}
			if id == 73 {
				e(sprint("Branch %d maps to %d", v, j), z, w, pct(z, i+1))
			} else {
				e("Rename R"+str(j), i+1, z+w, n+i)
			}
		}
	case 75, 76, 77, 80:
		a := seq(r.P[0])
		n := min(len(a), 20)
		s := make([]int, n)
		for i := range n {
			a[i] = clip(a[i], 1, 12)
		}
		next, ret, stall := 0, 0, 0
		for t := 1; ret < n && t < 500; t++ {
			bus := w
			var logs []string
			for i, v := range s {
				if v == 2 || v == 3 {
					a[i] = max(0, a[i]-1)
					if a[i] == 0 {
						if bus > 0 {
							bus--
							s[i] = 4
							logs = append(logs, "broadcast T"+str(i))
						} else {
							s[i] = 3
						}
					}
				}
			}
			for ret < n && s[ret] == 4 {
				s[ret] = 5
				ret++
				if id == 77 {
					break
				}
			}
			before := next
			for range choose(id == 80, y, 1) {
				if next >= n {
					break
				}
				active := 0
				hazard := false
				for j, v := range s[:next] {
					if v < 4 {
						active++
						hazard = hazard || j%4 == next%4
					}
				}
				if id == 77 && next-ret >= y || id != 77 && id != 80 && active >= y || id == 75 && hazard {
					break
				}
				s[next] = 1
				logs = append(logs, "issue T"+str(next))
				next++
			}
			stall += B(before == next && next < n)
			for i, v := range s {
				if v == 1 && (i < z || s[i-z] >= 4) {
					s[i] = 2
				}
				d(sprint("T%d %s", i, []string{"new", "needs T" + str(i-z), str(a[i]) + " left", "wait", "done", "retired"}[s[i]]))
			}
			e(sprint("Cycle %d · %s", t, choose(len(logs) == 0, "execute", strings.Join(logs, ", "))), ret, ratio(ret, t), stall)
		}
	case 78:
		for i := range x {
			e("Issue speculative bundle "+str(i), (i+1)*y, 0, 0)
		}
		e(choose(z == 1, "Commit speculative path", "Restore checkpoint"), 0, (1-z)*x*y, z*x*y)
	case 79:
		for i := range x {
			e("Speculative load "+str(i), i+1, 0, 0)
		}
		e("Store address resolves", x, x*B(y == z), x*B(y == z))
	}
}
