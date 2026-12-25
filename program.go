package main

import (
	"math/bits"
	"regexp"
	"slices"
)

func desc(a []int) { slices.Sort(a); slices.Reverse(a) }
func (r *Model) program() {
	id, x, y, z, w := r.args()
	e, d := r.e, r.detail
	switch id {
	case 111:
		for i := range 2 * x {
			n := min(i+1, 2*x-i-1)
			for j := range n {
				d("Frame " + str(j))
			}
			e(choose(i < x, "Call", "Return"), n, n*y, min(x, i+1)*y)
		}
	case 112:
		a := seq(r.P[0])
		for i, v := range a {
			a[i] = 1 << min(3, bits.Len(uint(max(1, v)))-1)
		}
		if y == 2 {
			desc(a)
		}
		m := 1
		for _, v := range a {
			k := choose(y == 1, 1, v)
			m = max(m, k)
			start := div(z, k) * k
			z = start + v
			w += v
			n := div(z, m) * m
			e(sprint("Place %d bytes", v), n, n-w, start)
		}
	case 113, 114:
		type block struct{ j, n int }
		a := []block{{0, z}}
		ops := regexp.MustCompile("-?[0-9]+").FindAllString(r.P[3], -1)
		if len(ops) == 0 {
			ops = []string{"1"}
		}
		count, fails := 0, 0
		for _, op := range ops {
			v := atoi(op)
			if v < 0 {
				for i, b := range a {
					if b.j == -v {
						a[i].j = 0
					}
				}
				if y == 0 {
					for i := len(a) - 1; i > 0; i-- {
						if a[i].j == 0 && a[i-1].j == 0 {
							a[i-1].n += a[i].n
							a = slices.Delete(a, i, i+1)
						}
					}
				}
			} else {
				count++
				j := -1
				for i, b := range a {
					if b.j == 0 && b.n >= v && (j < 0 || x == 1 && b.n < a[j].n || x == 2 && b.n > a[j].n) {
						j = i
					}
				}
				if j < 0 {
					fails++
				} else {
					if a[j].n > v {
						a = slices.Insert(a, j+1, block{0, a[j].n - v})
					}
					a[j] = block{count, v}
				}
			}
			free, largest := 0, 0
			for _, b := range a {
				if b.j == 0 {
					free += b.n
					largest = max(largest, b.n)
				}
				d(sprint("%s · %d", choose(b.j == 0, "Free", "#"+str(b.j)), b.n))
			}
			e(choose(v < 0, "Free allocation ", "Allocate ")+str(abs(v)), free, largest, fails)
		}
	case 115:
		a := []int{1 << x}
		for _, v := range seq(r.P[1]) {
			n := 1 << log(v)
			slices.Sort(a)
			j := slices.IndexFunc(a, func(k int) bool { return k >= n })
			if j >= 0 {
				h := a[j]
				a = slices.Delete(a, j, j+1)
				for h > n {
					h /= 2
					a = append(a, h)
				}
				z += n
				w += n - v
			}
			r.list(a)
			e(choose(j < 0, "Cannot fit ", "Allocate ")+str(v), z, w, len(a))
		}
	case 116:
		for i := 1; i <= x; i++ {
			k := div(i, z/y)
			r.sweep(i, k, k*z-i*y)
		}
	case 117:
		for i, v := range seq(r.P[1]) {
			if i%x == 0 {
				z = 0
			}
			z += v
			w = max(w, z)
			e("Reserve "+str(v), z, w, i/x)
		}
	case 118, 119:
		for i := range x {
			e("Link object "+str(i), i+1, i+1, 0)
		}
		e("Drop external root", 0, x, 0)
		e("Collect unreachable objects", 0, choose(z+y > 0, 0, x), []int{choose(y > 0, x, 1), x, 0}[z])
	case 120:
		var a []int
		for i := range 16 {
			a = append([]int{z}, a...)
			t := sum(a)
			for j := range a {
				a[j] = a[j] * x / 100
			}
			if len(a) >= y {
				w += a[y-1]
				a = a[:y-1]
			}
			r.list(a)
			e("Minor collection "+str(i), sum(a), w, t)
		}
	case 121, 122, 125:
		r.parse()
	case 123:
		for i := range 2 * x {
			v := min(i, 2*x-1-i)
			d("x from scope " + str(v-v%y))
			e("Find variable x", v, v-v%y, v%y+1)
		}
	case 124:
		for i := 0; i <= min(x, y); i++ {
			stop := i == min(x, y)
			if !stop {
				z += i
			}
			d("Check", choose(stop, "Exit", "Body"))
			e(choose(stop, "Exit loop", "Execute body"), i+1, i, z)
		}
	case 126:
		e("Define x1", 1, y)
		e("Define x2", 2, z)
		d("Select x" + str(x+1))
		e("x3 = φ(x1, x2)", 3, choose(x == 1, z, y))
	case 127:
		for i, v := range []int{2*x + y, x + y + 1, x + 1, 2} {
			e([]string{"Original", "Fold repeated constants", "Drop unused results", "Share common sum"}[i], v, 2*x+y-v)
		}
	case 128:
		var a []int
		for i, v := range seq(r.P[1]) {
			a = slices.DeleteFunc(a, func(k int) bool { return k <= i })
			a = append(a, i+v)
			if len(a) > x {
				j := slices.Index(a, high(a))
				a = slices.Delete(a, j, j+1)
				w++
			}
			for _, k := range a {
				d("Live until " + str(k))
			}
			e("Allocate value "+str(i), len(a), w)
		}
	case 129:
		a, q := seq(r.P[1]), make([]int, x)
		if z > 0 {
			desc(a)
		}
		for i, v := range a {
			j := slices.Index(q, slices.Min(q))
			q[j] += v
			r.list(q)
			e("Issue on unit "+str(j), high(q), i+1)
		}
	case 130:
		for i, v := range seq(r.P[1]) {
			d(sprint("0x%x", x+v))
			e("Patch symbol S"+str(i), x+v, i+1)
		}
	case 131:
		a := seq(r.P[2])
		for i, v := range a {
			a[i] = min(199, v)
		}
		if x > 1 {
			slices.Sort(a)
			j, _ := slices.BinarySearch(a, y)
			left := slices.Clone(a[:j])
			a = a[j:]
			if j > 0 && x != 4 {
				a = append(a, 199)
				if x == 3 {
					a = append(a, 0)
				}
			}
			if x != 3 {
				slices.Reverse(left)
			}
			a = append(a, left...)
		}
		for len(a) > 0 {
			if x == 1 {
				slices.SortStableFunc(a, func(i, j int) int { return abs(y-i) - abs(y-j) })
			}
			w += abs(a[0] - y)
			y = a[0]
			a = a[1:]
			r.list(a)
			e("Move to "+str(y), y, w)
		}
	case 132:
		for i := range y {
			e("Locate block "+str(i), choose(x > 0, i*7%37, i), []int{1, i + 1, 2}[x])
		}
	case 133:
		for x > 0 {
			x--
			e("Unlink name", x, y, 1)
		}
		for y > 0 {
			y--
			e("Close handle", 0, y, y > 0)
		}
	case 134:
		var a []int
		for _, v := range seq(r.P[1]) {
			if !slices.Contains(a, v) {
				z++
				for i := range x + 1 {
					if !slices.Contains(a, v+i) {
						a = append(a, v+i)
					}
				}
			}
			r.list(a)
			e("Read "+str(v), z, len(a))
		}
	case 135:
		for i := 1; i <= y; i++ {
			e(choose(i == y, "Power lost", "Append block"), i, i/x*x, i%x)
		}
	case 136:
		for i := range x {
			e([]string{"Begin update", "Write metadata", "Commit transaction", "Apply to home blocks"}[i], i >= y+1, y == 0 || i != 1)
		}
		e(choose(y == 0 && x == 3, "Replay journal", "Recover disk"), x >= 3, y == 0 || x != 2)
	case 137:
		for i := range z + 1 {
			e(choose(i == 0, "Array ready", sprint("Disk %d fails", i)), []int{2 * y, y, 2*y - 1}[x], i, i <= B(x > 0))
		}
	case 138, 139:
		a := seq(r.P[1])
		u := slices.Clone(a)
		slices.Sort(u)
		k := len(slices.Compact(u)) + x
		var q []int
		for i, v := range a {
			if len(q) == k {
				q = slices.DeleteFunc(q, func(n int) bool { return n < 0 })
				w += len(q)
			}
			if j := slices.Index(q, v); j >= 0 {
				q[j] = -1
			}
			q = append(q, v)
			stale := 0
			for _, n := range q {
				stale += B(n < 0)
				d(choose(n < 0, "Stale", str(n)))
			}
			e("Map logical page "+str(v), stale, w, ratio(i+1+w, i+1))
		}
	case 140:
		for i := 1; i <= x; i++ {
			r.sweep(i, ratio(1000000*min(i, y), z), div(i, y)*z)
		}
	}
}
func (r *Model) parse() {
	tokens := regexp.MustCompile(`[a-zA-Z]+|\d+|[^\s]`).FindAllString(r.P[0], -1)
	prec := map[string]int{"+": 1, "-": 1, "*": 2, "/": 2}
	var q, op, out []string
	n, i := 0, 0
	emit := func(msg string, v []string) {
		r.state = slices.Clone(v)
		r.e(msg, i, n, choose(r.ID == 121, 0, len(q)))
	}
	pop := func() {
		k := len(q)
		t := op[len(op)-1]
		if k < 2 || prec[t] == 0 {
			panic("Expected two operands. Check parentheses.")
		}
		op = op[:len(op)-1]
		a, b := q[k-2], q[k-1]
		n++
		tmp := "t" + str(n)
		out = append(out, tmp+" = "+a+" "+t+" "+b)
		q = append(q[:k-2], choose(r.ID == 125, tmp, "("+a+t+b+")"))
		emit("Reduce "+t, choose(r.ID == 125, out, q))
	}
	word := regexp.MustCompile(`^\w+$`)
	for _, v := range tokens {
		i++
		if r.ID == 121 {
			q = append(q, v)
			n += B(prec[v] > 0)
			emit(choose(prec[v] > 0, "Operator ", choose(digits.MatchString(v), "Integer ", choose(word.MatchString(v), "Name ", "Symbol ")))+v, q)
			continue
		}
		switch {
		case prec[v] > 0:
			for len(op) > 0 && prec[op[len(op)-1]] >= prec[v] {
				pop()
			}
			op = append(op, v)
		case v == "(":
			op = append(op, v)
		case v == ")":
			for len(op) > 0 && op[len(op)-1] != "(" {
				pop()
			}
			if len(op) == 0 {
				panic("Missing opening parenthesis")
			}
			op = op[:len(op)-1]
		case word.MatchString(v):
			q = append(q, v)
		default:
			panic("Unsupported symbol " + v)
		}
		emit("Read "+v, q)
	}
	if r.ID != 121 {
		for len(op) > 0 {
			pop()
		}
		if len(q) != 1 {
			panic("Enter a binary expression")
		}
	}
}
