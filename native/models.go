// Browser worker models, built with GOOS=js GOARCH=wasm.
package main

import (
	"encoding/json"
	"math"
	"strconv"
	"syscall/js"
)

type frame struct {
	Text  string    `json:"text"`
	M     []float64 `json:"m"`
	State []string  `json:"state"`
}

func div(n, d int) int { return (n + d - 1) / d }
func run(_ js.Value, args []js.Value) any {
	id := args[0].Int()
	var p [4]int
	for i, v := range args[1:] {
		p[i] = v.Int()
	}
	x, y, z, w := p[0], p[1], p[2], p[3]
	var trace []frame
	state := []string{}
	detail := func(a ...int) {
		state = []string{}
		for i, v := range a {
			state = append(state, "#"+strconv.Itoa(i+1)+" · "+strconv.Itoa(v))
		}
	}
	emit := func(s string, m ...float64) {
		for j, v := range m {
			m[j] = math.Round(v*100) / 100
		}
		trace = append(trace, frame{s, m, state})
		state = []string{}
	}
	step := func(s string, v ...int) {
		a := []float64{}
		for _, n := range v {
			a = append(a, float64(n))
		}
		emit(s, a...)
	}
	f := func(n int) float64 { return float64(n) }
	a, b, c := 0, 0, 0
	switch id {
	case 191:
		for i := 1; i <= 16; i++ {
			step("Publish message", i, i*(1+y*(x-1)))
		}
	case 192:
		for i := 0; i <= y; i++ {
			if x != 0 || i > 0 {
				a++
			}
			step("Delivery attempt", i+1, a, max(0, a-1))
			if x == 2 || i > 0 {
				break
			}
		}
	case 193:
		for i := 1; i <= y; i++ {
			q := make([]int, i)
			for k := 0; k < x; k++ {
				q[k%i]++
			}
			detail(q...)
			step("Rebalance assignments", i, max(0, i-x), div(x, i))
		}
	case 194:
		q := make([]int, x)
		for i := 0; i < 32; i++ {
			a, b = 0, 0
			for j := range q {
				v := 20 * (100 - y) / (100 * x)
				if j == 0 {
					v += 20 * y / 100
				}
				q[j] = max(0, q[j]+v-z)
				a = max(a, q[j])
				b += q[j]
			}
			detail(q...)
			step("Process partition queues", a, b)
		}
	case 195:
		for a < 64 {
			k := min(64-a, x, 1+y/z)
			a += k
			t := y
			if k == x {
				t = (k - 1) * z
			}
			step("Flush batch", a, k, t)
		}
	case 196:
		for i := 0; i < 12; i++ {
			if i == 0 || i*y-b >= x {
				a++
				b = i * y
			}
			step("Replay event ID 1", i+1, a, a-1)
		}
	case 197:
		for i := 1; i <= 24; i++ {
			a++
			if i%y == 0 {
				b++
				a += x
			}
			step("Handle record", a, b, i-b)
		}
	case 198:
		for i := 0; i < 32; i++ {
			a = i/y + 1
			if i >= x {
				a -= (i-x)/y + 1
			}
			b += a
			step("Assign event to windows", a, b)
		}
	case 199:
		for i := 0; i < 30; i++ {
			t := i
			if i%3 == 2 {
				t -= y
			}
			a = max(a, t)
			if t < a-x {
				b++
			}
			step("Compare event to watermark", t, a-x, b)
		}
	case 200:
		for i := 1; i <= y; i++ {
			step("Process record", i, i/x*x, i%x)
		}
	case 201:
		for i := 1; i <= x; i++ {
			a = min(i, y-1)
			step("Check build cache", a*z, (i-a)*z)
		}
	case 202:
		for i := 1; i <= x; i++ {
			step("Container joins host", 1+(i-1)*y, i-(i-1)*z)
		}
	case 203:
		for i := 0; i < 48; i++ {
			if i%y < x {
				a++
			}
			emit("Apply quota", f(a), f(i+1-a), 100*f(a)/f(i+1))
		}
	case 204:
		for i := 0; i < 24; i++ {
			v := min(z-b, max(0, a+y-x))
			b += v
			a -= v
			if a+y > x {
				c++
			} else {
				a += y
			}
			step("Request memory", a, b, c)
		}
	case 205:
		q := make([]int, x)
		for i := 1; i <= 24; i++ {
			j := -1
			for k, r := range q {
				if (r+1)*z <= 8 && (r+1)*w <= 16 && (j < 0 || y == 0 && r < q[j]) {
					j = k
				}
			}
			if j >= 0 {
				if q[j] == 0 {
					a++
				}
				q[j]++
			} else {
				b++
			}
			detail(q...)
			step("Place pod on 8 CPU, 16 GiB node", i-b, b, a)
		}
	case 206:
		a = 1
		for i := 0; i < 36; i++ {
			d := 60
			if i >= 4 && i < 19 {
				d = 310
			}
			if b > 0 && i >= c {
				a = b
				b = 0
			}
			target := div(d, x)
			if b == 0 && (target > a || target < a && i >= 19+z) {
				b = target
				c = i + y
			}
			step("Reconcile replica count", d, a, max(0, b-a))
		}
	case 207:
		for a < x {
			b = min(x-a, y)
			for i := 0; i < z; i++ {
				step("Await readiness", x-a, a, b)
			}
			a += b
			step("Retire old replicas", x-a, a, 0)
		}
	case 208:
		for i := 1; i <= 36; i++ {
			a++
			if a >= x {
				step("Ready", 1, b, 0)
				continue
			}
			if a%y == 0 {
				c++
			}
			if c >= z {
				a = 0
				c = 0
				b++
			}
			step("Starting", 0, b, c)
		}
	case 209:
		for i := 0; i <= z+x; i++ {
			a = min(max(0, i-z), x, y)
			step("Reassign one pod per tick", x-a, a)
		}
	case 210:
		a = 1
		for i := 0; i < 48; i++ {
			d := 2
			if i < y {
				d = 24
			}
			if i == x && i < y {
				a = max(1, div(d, z))
			}
			if i > y+x {
				a = max(1, div(d, z))
			}
			step("Reconcile capacity", d, a, max(0, d-a*z))
		}
	case 211:
		for i := 1; i <= x; i++ {
			step("Add one billion parameters", i*y, i*z, i*(y+z))
		}
	case 213:
		for i := 1; i <= x; i++ {
			emit("FP16 score matrix, length "+strconv.Itoa(128*i), f(i*i*y)/32, f(z*z*y)/524288)
		}
	case 214:
		for i := 1; i <= x; i++ {
			emit("Append 128 tokens, FP16, head width 128", f(i*128), f(i*y*z*w)/16)
		}
	case 215:
		for i := 1; i <= y; i++ {
			v := 17*i%119 + 1
			a += v
			b += div(v, x) * x
			step("Allocate sequence", a, b, b-a)
		}
	case 216:
		q := make([]int, x)
		for b < z {
			for j, r := range q {
				if r == 0 && a < z && (y == 0 || a == b || a%x != 0) {
					q[j] = 2 + (a*7)%11
					a++
				}
			}
			for j, v := range q {
				if v > 0 {
					q[j]--
					c++
					if q[j] == 0 {
						b++
					}
				}
			}
			detail(q...)
			step("Decode one token per active sequence", a-b, c, b)
		}
	case 217:
		for a < x {
			k := min(y, x-a)
			a += k
			b += z
			step("Prefill and decode", a, b, k+z)
		}
	case 218:
		for i := 1; i <= 2*(x-1); i++ {
			s := "Reduce-scatter"
			if i >= x {
				s = "All-gather"
			}
			m := f(i*y) / f(x)
			emit(s, f(i), m, m*1.048576/f(z))
		}
	case 219:
		for i := 1; i < x+y; i++ {
			v := min(i, x, y, x+y-i)
			a += v
			emit("Forward pipeline", f(v), 100*(1-f(a)/f(x*i)), f(max(0, i-x+1)))
		}
	case 220:
		for i := 1; i <= x; i++ {
			mem, tx := f(y+z), 2*f(y*(i-1))/f(i)
			if w == 1 {
				mem = f(y)/f(i) + f(z)
				tx = 2 * f(z*(i-1)) / f(i)
			}
			if w == 2 {
				mem = f(y)/f(i) + f(z)
				tx = f(z * (i - 1))
			}
			emit("Partition across "+strconv.Itoa(i)+" devices", mem, tx)
		}
	case 221:
		for i := 1; i <= 2*x; i++ {
			emit("Timer tick", f(i%x), f(i*z)/f(y), f(i/x))
		}
	case 222:
		for i := 0; i < 2*y; i++ {
			a = 0
			if i%y*100 < x*y {
				a = 1
				b++
			}
			emit("Compare counter", f(a), f(i%y), 100*f(b)/f(i+1))
		}
	case 223:
		v := (x << 1) | 512
		for i := 0; i < 10; i++ {
			j := (2*i + 1) * 100 / (2 * (100 + y))
			a = v >> i & 1
			b = v >> j & 1
			if j >= 10 {
				b = 1
			}
			if a != b {
				c++
			}
			step("Sample 8N1 frame", a, b, c)
		}
	case 224:
		for i := 7; i >= 0; i-- {
			a = x >> i & 1
			b = x >> (i + y) & 1
			c = 2*c + b
			step("Sample serial bit", a, b, c)
		}
	case 225:
		for i := 6; i >= 0; i-- {
			a = x >> i & 1
			b = y >> i & 1
			s := "Both controllers driving"
			if a > b {
				s = "B wins"
			}
			if b > a {
				s = "A wins"
			}
			step(s, a, b, a&b)
			if a != b {
				break
			}
		}
	case 226:
		a = x
		b = 3
		for i := 0; a+b > 0; i++ {
			if i >= y && b > 0 && (z == 0 || a == 0) {
				b--
			} else if a > 0 {
				if i >= y {
					c++
				}
				a--
			}
			step("Dispatch interrupt", a, b, c)
		}
	case 227:
		q := []int{y, z}
		left := [2]int{}
		for i := 0; i < 48; i++ {
			j := -1
			best := 999
			for k, t := range q {
				if i%t == 0 {
					if left[k] > 0 {
						c++
					}
					left[k] = w
				}
				d := t
				if x == 0 {
					d = (i/t + 1) * t
				}
				if left[k] > 0 && d < best {
					j = k
					best = d
				}
			}
			if j >= 0 {
				left[j]--
			}
			step("Schedule periodic jobs, 0 idle", j+1, c, left[0]+left[1])
		}
	case 228:
		for i := 0; i < 48; i++ {
			if i >= y && i < y+z {
				a++
			} else {
				a = 0
			}
			if a >= x {
				a = 0
				b++
			}
			step("Check heartbeat", a, b)
		}
	case 229:
		for i := 0; i < 64; i++ {
			v := math.Sin(2 * math.Pi * f(x*i) / f(y))
			m := f((1 << uint(z)) - 1)
			r := math.Round((v+1)*m/2)*2/m - 1
			emit("ADC sample", v, r, 1000*math.Abs(v-r))
		}
	case 230:
		finish := 0
		for i := 0; i < 80; i++ {
			if i == finish && a > 0 {
				finish += y
				a--
				b++
			}
			if i%x == 0 {
				if a >= z {
					c++
				} else {
					if a == 0 {
						finish = i + y
					}
					a++
				}
			}
			step("Buffer transfer", b, c, a)
		}
	case 231:
		for i := 1; i <= x; i++ {
			s := 100 / (f(y) + f(100-y)/f(i))
			emit("Workers "+strconv.Itoa(i), s, 100*s/f(i))
		}
	case 232:
		for i := 1; i <= x; i++ {
			emit("Intensity "+strconv.Itoa(i)+" FLOP/B", min(f(y), f(i*z)/1000), f(y))
		}
	case 233:
		for t := 0; t < 2*x+y-2; t++ {
			a = 0
			state = []string{}
			for i := 0; i < x; i++ {
				row := ""
				for j := 0; j < x; j++ {
					k := t - i - j
					if k >= 0 && k < y {
						a++
						row += "■ "
					} else {
						row += "· "
					}
				}
				state = append(state, row)
			}
			b += a
			emit("Wavefront "+strconv.Itoa(t), f(a), f(b), 100*f(a)/f(x*x))
		}
	case 234:
		for i := 1; i <= x; i++ {
			a = i * i * y
			b = i * i
			step("Tile side "+strconv.Itoa(i), []int{y + 2*a, 2 * a, b*2 + a}[z], []int{a, b, a}[z], a)
		}
	case 235:
		for i := 1; i <= x; i++ {
			a = 12 * i * i
			b = 0
			if a <= y*1024 {
				b = 1
			}
			emit("FP32 tile side "+strconv.Itoa(i), f(a), f(b), f(8*z*z*div(z, i))/1024)
		}
	case 236:
		for i := y; i <= x; i++ {
			step("Valid convolution side "+strconv.Itoa(i), 4*z*i*i, 4*z*(i-y+1)*(i-y+1)*y*y)
		}
	case 237:
		for i := 1; i <= x; i++ {
			m := f(1 << (y - 1))
			k := f(1 << i)
			v := f(z) / 100
			r := math.Round(v * k)
			q := min(m-1, max(-m, r))
			sat := 0
			if q != r {
				sat = 1
			}
			emit("Fraction bits "+strconv.Itoa(i), q/k, 1000*math.Abs(v-q/k), f(sat))
		}
	case 238:
		for i := 1; i <= x; i++ {
			q := make([]int, i)
			a, b = 0, 0
			for j := 0; j < 256; j++ {
				if (j*37+j*j)%100 >= y {
					q[j%i]++
					a++
					b = max(b, q[j%i])
				}
			}
			detail(q...)
			step("Distribute nonzeros", a, b, b*i-a)
		}
	case 239:
		for i := 1; i <= x; i++ {
			a = (y + z) * i
			b = y + z + (i-1)*max(y, z)
			step("Process tile", a, b, a-b)
		}
	case 240:
		for i := 1; i <= x; i++ {
			v := f(y) / 1000
			power := 2 + v*v*f(i*z)/100
			ms := 1000 / f(i*z)
			emit("Modeled clock "+strconv.Itoa(i*100)+" MHz", power, ms, power*ms)
		}
	}
	data, _ := json.Marshal(trace)
	return string(data)
}
func main() { js.Global().Set("goSim", js.FuncOf(run)); select {} }
