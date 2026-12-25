package main

import (
	"math"
	"slices"
	"strings"
)

func row(a ...string) string { return "<tr><td>" + strings.Join(a, "</td><td>") + "</td></tr>" }
func table(names []string, rows string) string {
	var h string
	for _, v := range names {
		h += "<th>" + esc(v) + "</th>"
	}
	return `<div class="scroll"><table><thead><tr>` + h + "</tr></thead><tbody>" + rows + "</tbody></table></div>"
}
func dot(i int) string { return `<i class="dot" style="background:` + colors[i%8] + `"></i>` }
func pid(i int) string { return `<span class="pid">` + dot(i) + "P" + str(i+1) + "</span>" }
func legend(names []string) string {
	s := `<div class="chartkey">`
	for i, n := range names {
		s += `<span class="key">` + dot(i) + esc(n) + "</span>"
	}
	return s + "</div>"
}
func stat(label, num, unit, extra string) string {
	return `<div class="stat"><span>` + esc(label) + "</span><strong>" + esc(num) + " <em>" + esc(unit) + "</em></strong>" + extra + "</div>"
}
func spark(a []float64, k int) string {
	if len(a) == 0 {
		return ""
	}
	lo, hi := slices.Min(a), slices.Max(a)
	if lo == hi {
		lo -= 1
		hi += 1
	}
	var b strings.Builder
	for i, v := range a {
		if len(a) > 150 && i%div(len(a), 150) != 0 && i != len(a)-1 {
			continue
		}
		b.WriteString(sprint("%.1f,%.1f ", ratio(i*160, len(a)-1), 29-26*(v-lo)/(hi-lo)))
	}
	return sprint(`<svg viewBox="0 0 160 32" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,32 %s 160,32" fill="%s20"/><polyline points="%s" stroke="%s" stroke-width="2" vector-effect="non-scaling-stroke" fill="none"/></svg>`, b.String(), colors[k%8], b.String(), colors[k%8])
}

var chartW, chartH float64

func compact(v float64) string {
	if math.Abs(v) >= 10000 || math.Abs(v) < .01 && v != 0 {
		return sprint("%.1e", v)
	}
	return mv(math.Round(v*100) / 100)
}
func drawChart() {
	el := by("chart")
	chartW = max(260, el.Get("clientWidth").Float())
	chartH = math.Round(min(376, max(250, G.Get("innerWidth").Float()*.21)))
	w, h := chartW-79, chartH-66
	n := len(trace.Frames)
	dx := w / f(n)
	var b strings.Builder
	write := func(s string, v ...any) { b.WriteString(sprint(s, v...)) }
	write(`<svg role="img" aria-label="%s" viewBox="0 0 %g %g" preserveAspectRatio="none" style="height:%gpx"><g transform="translate(56 30)">`, esc(current.Title), chartW, chartH, chartH)
	step := div(n, max(2, int(w/46)))
	for i := 0; i <= n; i += step {
		xx := dx * f(i)
		write(`<path d="M%.2f 0v%g" stroke="#232a34"/><text fill="#8995a9" text-anchor="middle" x="%.2f" y="%g">%d</text>`, xx, h, xx, h+23, i)
	}
	if cpu() {
		nproc := len(trace.Frames[0].State)
		dy := h / f(nproc)
		for j := range nproc {
			yy := dy * f(j)
			write(`<text x="-15" y="%.2f" text-anchor="end" dominant-baseline="middle" fill="%s" font-weight="600">P%d</text><path d="M0 %.2fh%g" stroke="#252b35"/>`, yy+dy*.5, colors[j], j+1, yy+dy, w)
			for i := 0; i < n; {
				if !slices.Contains(trace.Frames[i].Lanes, j) {
					i++
					continue
				}
				k := i + 1
				for k < n && slices.Contains(trace.Frames[k].Lanes, j) {
					k++
				}
				xx, width := dx*f(i), dx*f(k-i)
				write(`<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx="4" fill="%s"><title>P%d · %d–%d</title></rect>`, xx+.5, yy+dy*.14, max(.8, width-1), dy*.72, colors[j], j+1, i, k)
				if width > 28 && dy > 22 {
					write(`<text x="%.2f" y="%.2f" font-size="12" font-weight="700" fill="#101621" text-anchor="middle" dominant-baseline="middle">P%d</text>`, xx+width/2, yy+dy*.5, j+1)
				}
				i = k
			}
		}
	} else {
		lo, hi := 0., 0.
		for _, s := range trace.Stats {
			lo = min(lo, s[0])
			hi = max(hi, s[2])
		}
		if hi == lo {
			hi++
		}
		for i := range 5 {
			yy := h * f(i) / 4
			write(`<path d="M0 %.2fh%g" stroke="#252b35"/><text x="-9" y="%.2f" font-size="10" fill="#98a5bb" text-anchor="end">%s</text>`, yy, w, yy+4, compact(hi-(hi-lo)*f(i)/4))
		}
		for j := range trace.Stats {
			write(`<polyline stroke="%s" stroke-width="2.2" fill="none" stroke-linejoin="round" points="`, colors[j])
			for i, fr := range trace.Frames {
				write("%.2f,%.2f ", dx*f(i+1), h*(hi-fr.M[j])/(hi-lo))
			}
			write(`"/>`)
			if n <= 55 {
				for i, fr := range trace.Frames {
					write(`<circle cx="%.2f" cy="%.2f" r="3" fill="%s"><title>%s · %s</title></circle>`, dx*f(i+1), h*(hi-fr.M[j])/(hi-lo), colors[j], esc(current.Metrics[j]), mv(fr.M[j]))
				}
			}
		}
	}
	write(`<path d="M0 %gh%g" stroke="#303947"/><rect id="future" height="%g" fill="#090c12" opacity=".42"/><g id="cursor"><path d="M0 -6V%g" stroke="#59efc1" stroke-width="1.6" stroke-dasharray="5 3"/><path d="M-5 -7h10L0 0Z" fill="#59efc1"/><text id="pointer" text-anchor="middle" fill="#59efc1" y="-13"></text></g></g></svg>`, h, w, h, h)
	put("chart", b.String())
}
func paint(redraw bool) {
	n := len(trace.Frames)
	if n == 0 || !by("chart").Truthy() {
		return
	}
	if redraw {
		drawChart()
	}
	fr := trace.Frames[max(0, pos-1)]
	w := chartW - 79
	xx := w * ratio(pos, n)
	by("future").Call("setAttribute", "x", xx)
	by("future").Call("setAttribute", "width", max(0, w-xx))
	by("cursor").Call("setAttribute", "transform", sprint("translate(%.2f 0)", xx))
	say("pointer", str(pos))
	by("scrub").Set("value", pos)
	by("scrub").Get("style").Call("setProperty", "--pos", mv(pct(pos, n))+"%")
	say("position", sprint("%d / %d", pos, n))
	put("step", choose(cpu(), "T = ", "Step ")+str(pos)+" <b>"+choose(cpu(), "ticks", "of "+str(n))+"</b>")
	by("prev").Set("disabled", pos == 0)
	by("next").Set("disabled", pos == n)
	ix := series(len(fr.M), func(i int) int { return i })
	if cpu() {
		ix = []int{4, 1, 2, 3}
	}
	s := ""
	for k, j := range ix {
		v := make([]float64, pos+1)
		for i := range pos {
			v[i+1] = trace.Frames[i].M[j]
		}
		name, unit := current.Metrics[j], ""
		if cpu() {
			unit = "ticks"
			if j == 4 {
				name = "CPU utilization"
				unit = "%"
			}
		}
		s += stat(name, mv(v[pos]), unit, spark(v, choose(cpu(), []int{1, 0, 2, 3, 4}[k], k)))
	}
	put("stats", s)
	rows := ""
	msg := esc(choose(pos == 0, "Ready to start", fr.Text))
	if cpu() {
		for i, v := range fr.State {
			a := strings.Split(v, "|")
			if pos == 0 {
				a[3] = a[2]
				a[4] = "0"
				a[7] = choose(a[1] == "0", "Ready", "New")
			}
			if a[7] == "Running" {
				a[7] = `<span class="good">Running</span>`
			}
			rows += row(pid(i), a[1], a[2], a[3], a[4], a[7])
		}
		put("state", panel("Process state", "table", table([]string{"Process", "Arrival", "Burst", "Remaining", "Wait", "Status"}, rows)+`<div class="event">`+icon("terminal")+msg+"</div>", sprint("<small>%d processes</small>", len(fr.State))))
	} else {
		for i := max(0, pos-5); i < pos; i++ {
			a := []string{str(i + 1)}
			for _, v := range trace.Frames[i].M {
				a = append(a, mv(v))
			}
			rows += row(a...)
		}
		put("state", panel("Current state", "terminal", `<div class="pad"><div class="txt">`+msg+"</div>"+visual(fr.State)+"</div>"+table(append([]string{"Step"}, current.Metrics...), rows), ""))
	}
}
func visual(a []string) string {
	if pos == 0 {
		return ""
	}
	id := current.ID
	if id == 233 {
		s := sprint(`<div class="pe" style="--n:%d">`, len(a))
		for _, v := range a {
			for _, c := range strings.ReplaceAll(v, " ", "") {
				s += `<i class="` + choose(c == '■', "on", "") + `"></i>`
			}
		}
		return s + "</div><small>Lit cells are active processing elements.</small>"
	}
	if id >= 42 && id <= 45 || slices.Contains([]int{13, 14, 16, 17, 175}, id) {
		x, y := atoi(params[0]), 0
		if len(params) > 1 {
			y = atoi(params[1])
		}
		n := choose(id >= 42 && id <= 45, 32, x)
		s := `<div class="lanes">`
		for i := range n {
			v := "–"
			if i < len(a) {
				v = a[i]
			}
			k := i
			if id == 44 || id == 45 {
				k = choose(id == 44, (i*x+y)/8, i*(x+y)%32)
				v = choose(i < pos, str(k), "–")
			}
			c := colors[k%8]
			s += sprint(`<span title="Index %d" style="%s">%s</span>`, i, choose(v == "–", "", "background:"+c+"30;color:"+c), esc(v))
		}
		return s + "</div><small>" + choose(id >= 42 && id <= 45, "Lanes 0–31 in row order", "Slot contents in index order") + "</small>"
	}
	s := `<div class="chips">`
	for _, v := range a {
		c := ""
		if strings.Contains(v, " left") {
			c = colors[1]
		} else if strings.Contains(v, "needs") {
			c = colors[3]
		} else if strings.Contains(v, "retired") {
			c = colors[0]
		}
		s += `<span class="chip" style="color:` + c + `">` + esc(v) + "</span>"
	}
	return s + "</div>"
}
