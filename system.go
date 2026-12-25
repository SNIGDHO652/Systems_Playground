package main

import (
	"regexp"
	"slices"
	"strings"
)

func (r *Model) system() {
	id, x, y, z, w := r.args()
	e, d := r.e, r.detail
	switch id {
	case 81:
		for i := range 24 {
			v := i * z
			d("Column " + str(v/(x*y)%8))
			e("Block "+str(v), v%x, v/x%y, v/(x*y*8))
		}
	case 82, 83:
		a := seq(r.P[1])
		row, t := -1, 0
		for i := 1; len(a) > 0; i++ {
			j := 0
			if id == 83 && x > 0 {
				j = max(0, slices.Index(a, row))
			}
			v := a[j]
			a = slices.Delete(a, j, j+1)
			t += choose(row == v, 1, 5)
			w += t
			z += B(row == v)
			r.list(a)
			e(sprint("Row %d %s", v, choose(row == v, "hit", "activate")), z, t, ratio(w, i))
			row = choose(id == 82 && x > 0, -1, v)
		}
	case 84:
		a := make([]int, x)
		for i := range 32 {
			j := i * y % x
			z += B(a[j] == 0)
			a[j] += 4
			r.list(a)
			e(sprint("Request %d enters bank %d", i, j), z, high(a), ratio(i+1, high(a)))
		}
	case 85:
		for i := range 60 {
			b := i%x < y
			z += B(b)
			e(choose(b, "Refreshing", "Accept requests"), z, i+1-z, pct(z, i+1))
		}
	case 86:
		for i := range 24 {
			t := i + 1 + i/x*y
			read := i/x%2 == 0
			if read {
				z = t
			}
			e(choose(read, "Read burst", "Write burst"), i/x, t, z)
		}
	case 87:
		for i := 1; i <= x; i++ {
			t := div(64, i)*y + 63%i
			r.sweep(i, t, ratio(6400, t))
		}
	case 88:
		for i := 1; i <= x; i++ {
			r.sweep(i, i+y, pct(i, i+y), ratio(4*i, i+y))
		}
	case 89:
		a := map[[3]int]int{}
		peak := 0
		for i := range z {
			p := [2]int{int(r.random() * f(x)), int(r.random() * f(x))}
			h := p[0] + p[1]
			w += h
			d(sprint("%d,%d", p[0], p[1]))
			for _, j := range []int{y, 1 - y} {
				for p[j] > 0 {
					k := [3]int{p[0], p[1], j}
					a[k]++
					peak = max(peak, a[k])
					p[j]--
					d(sprint("%d,%d", p[0], p[1]))
				}
			}
			e(sprint("Packet %d to (0,0)", i), h, peak, ratio(w, i+1))
		}
	case 90:
		for i := range 32 {
			c := i / 4 % 2
			m := []int{c, i % 2, 0}[x]
			z += B(c != m)
			e(sprint("Socket %d reads node %d", c, m), z, pct(z, i+1), i+1+z*(y-1))
		}
	case 91:
		for i := range 16 {
			e(sprint("Core %d writes block %d", i%2, i%2*x/y), i+1, i*B(x < y))
		}
	case 92, 93, 94:
		a := strings.Split(strings.Repeat("I", x), "")
		ops := regexp.MustCompile("[RW][0-9]+").FindAllString(strings.ToUpper(r.P[1]), -1)
		if len(ops) == 0 {
			ops = []string{"R0"}
		}
		tx := 0
		for _, op := range ops {
			j := atoi(op[1:]) % x
			read := op[0] == 'R'
			if a[j] == "I" || !read && a[j] == "S" {
				tx++
				n := 0
				for i, v := range a {
					if i != j && v != "I" {
						n++
						a[i] = choose(read, "S", "I")
						z += B(!read)
					}
				}
				w += choose(id == 94, 1+n, x-1)
				a[j] = choose(id != 92 && n == 0, "E", "S")
			}
			if !read {
				a[j] = "M"
			}
			for i, v := range a {
				d(sprint("C%d %s", i, v))
			}
			e(op+" · core "+str(j), tx, z, w)
		}
	case 95, 96, 97:
		for i := range 4 {
			ok := choose(id == 97, x == 0 || i != 2, i != 0 || id == 95 && x == 1 || id == 96 && x == 0)
			z += B(ok)
			e(sprint("(%d, %d) %s", i/2, i%2, choose(ok, "allowed", "excluded")), z, i+1-z)
		}
	case 98:
		for i := 1; i <= x; i++ {
			t := choose(z == 1, y+i, i*y)
			r.sweep(i, t, ratio(i*y, t))
		}
	case 99:
		for i := range x {
			if y == 0 || i == 0 {
				z += x - i - 1
			}
			e(sprint("Thread %d wins", i), i+1, z, z+i+1)
		}
	case 100:
		e("Observe address A", 0, 0)
		for i := range y {
			d("B")
			e("Remove A", 2*i+1, 0)
			d("A")
			e("Reuse address A", 2*i+2, 0)
		}
		e(choose(x == 1, "Version mismatch", "Address still matches"), 2*y, 1-x)
	case 101:
		var a [3]int
		for _, k := range []int{0, 1, 2, 0, 1} {
			a[k] += []int{1, x, y}[k]
			e([]string{"Ready", "Running", "Blocked"}[k], a[0], a[1], a[2])
		}
		e("Exit", a[0], a[1], a[2])
	case 102:
		e("Fork and exec", x, z, w)
		for i := range x {
			z++
			e(sprint("Child %d exits", i), x-i-1, z, w)
			if y > 0 {
				z--
				w++
				e("Parent waits", x-i-1, z, w)
			}
		}
		for z > 0 {
			z--
			w++
			e("Reap child", 0, z, w)
		}
	case 103:
		for i := range x {
			e("Duplicate descriptor", i+2, 0)
		}
		for i := range x + 1 {
			e("Read and close descriptor "+str(i), x-i, (i+1)*y)
		}
	case 104:
		a, b := 0, 0
		for range 24 {
			b += B(a+y > x)
			a = min(a+y, x)
			n := min(z, a)
			a -= n
			w += n
			e(sprint("Read %d bytes", n), a, b, w)
		}
	default:
		for i := 1; i <= x; i++ {
			switch id {
			case 105:
				r.sweep(i, 2*div(y, i), y+div(y, i)*z)
			case 106:
				r.sweep(i, pct(i, i+y+z), i+y+z)
			case 107:
				r.sweep(i, div(100, i), y*z, f(i)/2)
			case 108:
				r.sweep(i, y, i)
			case 109:
				r.sweep(i, div(64, min(i, y))*z, div(64, y)*z)
			case 110:
				r.sweep(i, i, y, i-y)
			}
		}
	}
}
