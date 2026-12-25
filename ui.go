package main

import (
	_ "embed"
	"html"
	"math"
	"slices"
	"strconv"
	"strings"
	"syscall/js"
	"time"
)

//go:embed shell.html
var shell string

//go:embed icons.json
var icons []byte
var paths map[string]string
var doc = G.Get("document")
var esc = html.EscapeString
var colors = []string{"#65a3ff", "#42dbb1", "#bd92ff", "#f9b65c", "#fb7c91", "#65d6ef", "#df86e5", "#bad670"}

type Group struct {
	Name, Icon string
	D          []int
}

var groups = []Group{{"Operating systems", "os", []int{0, 1, 3, 10, 11, 13}}, {"CPU architecture", "chip", []int{5, 6, 7, 2, 8, 9}}, {"GPU & accelerators", "gpu", []int{4, 23, 21}}, {"Compilers & embedded", "code", []int{12, 22}}, {"Networking", "network", []int{14, 15}}, {"Distributed systems", "server", []int{16, 17, 18, 19, 20}}}

type Entry struct {
	Lab
	Key string
	D   int
	Raw string
}

func entries() []Entry {
	a := make([]Entry, len(catalog))
	for i, l := range catalog {
		a[i] = Entry{l, str(l.ID), i / 10, ""}
	}
	for _, v := range installed {
		a = append(a, v.Entry)
	}
	return a
}

var current Entry
var params []string
var trace Reply
var pos, version int
var gpuEnabled = true
var debounce, playback, notice *time.Timer
var playing bool
var dash bool
var lastRun Run

func by(id string) js.Value { return doc.Call("getElementById", id) }
func put(id, v string) {
	if t := by(id); t.Truthy() {
		t.Set("innerHTML", v)
	}
}
func say(id, v string) {
	if t := by(id); t.Truthy() {
		t.Set("textContent", v)
	}
}
func value(id string) string {
	if t := by(id); t.Truthy() {
		return t.Get("value").String()
	}
	return ""
}
func mv(n float64) string { return strconv.FormatFloat(math.Round(n*1000)/1000, 'f', -1, 64) }
func icon(k string) string {
	if k == "" {
		return ""
	}
	return sprint(`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="%s" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="%s"/></svg>`, choose(k == "play" || k == "pause", "currentColor", "none"), paths[k])
}
func btn(id, label, k, cls string) string {
	return sprint(`<button id="%s" class="%s" aria-label="%s" title="%s">%s%s</button>`, esc(id), cls, esc(label), esc(label), icon(k), choose(cls == "icon", "", esc(label)))
}
func panel(title, k, body, right string) string {
	return `<section class="panel"><div class="panelhead"><h2>` + icon(k) + esc(title) + "</h2>" + right + "</div>" + body + "</section>"
}
func opt(v, label string, sel bool) string {
	return sprint(`<option value="%s" %s>%s</option>`, esc(v), choose(sel, "selected", ""), esc(label))
}
func toast(t string) {
	say("toast", t)
	if notice != nil {
		notice.Stop()
	}
	notice = time.AfterFunc(4*time.Second, func() { say("toast", "") })
}
func cpu() bool { return current.ID >= 1 && current.ID <= 10 }
func tree() {
	q := strings.ToLower(strings.TrimSpace(value("search")))
	a := entries()
	var b strings.Builder
	b.WriteString(`<div class="caps">` + choose(q == "", "Explorer", "Search results") + "</div>")
	link := func(l Entry) {
		b.WriteString(sprint(`<a href="#%s" class="%s">%s</a>`, esc(l.Key), choose(l.Key == current.Key && !dash, "active", ""), esc(l.Title)))
	}
	if q != "" {
		n := 0
		for _, l := range a {
			if strings.Contains(strings.ToLower(l.Title+" "+l.Domain+" "+l.Goal+" "+l.Note+" "+l.Key), q) {
				link(l)
				n++
			}
		}
		if n == 0 {
			b.WriteString(`<p class="pad">No simulations found.</p>`)
		}
	} else {
		folder := func(name, k string, active bool) {
			b.WriteString("<details " + choose(active, "open", "") + "><summary>" + icon(k) + esc(name) + icon("right") + "</summary>")
		}
		for _, g := range groups {
			folder(g.Name, g.Icon, slices.Contains(g.D, current.D))
			for _, j := range g.D {
				folder(catalog[j*10].Domain, "layers", current.D == j)
				b.WriteString(`<div class="branch">`)
				for _, l := range a {
					if l.D == j {
						link(l)
					}
				}
				b.WriteString(btn("add-"+str(j), "Add simulator", "plus", "add") + "</div></details>")
			}
			b.WriteString("</details>")
		}
	}
	put("tree", b.String())
	say("count", str(len(installed)))
	if q == "" {
		if el := doc.Call("querySelector", "nav .active"); el.Truthy() {
			el.Call("scrollIntoView", obj{"block": "nearest"})
		}
	}
}
func route() {
	version++
	pause()
	if debounce != nil {
		debounce.Stop()
	}
	by("modal").Call("close")
	doc.Get("body").Get("classList").Call("remove", "open")
	by("search").Set("value", "")
	key := strings.TrimPrefix(G.Get("location").Get("hash").String(), "#")
	dash = key == "dashboard"
	a := entries()
	if current.Key == "" || !dash {
		current = a[0]
	}
	for _, l := range a {
		if l.Key == key {
			current = l
			break
		}
	}
	by("simTab").Set("href", "#"+current.Key)
	by("simTab").Get("classList").Call("toggle", "active", !dash)
	by("dashTab").Get("classList").Call("toggle", "active", dash)
	tree()
	G.Call("scrollTo", 0, 0)
	if dash {
		doc.Set("title", "Dashboard · Systems Playground")
		dashboard()
		return
	}
	c := current
	doc.Set("title", c.Title+" · Systems Playground")
	params = c.defaults()
	if replay != nil {
		params = replay
		replay = nil
	}
	pos = 0
	trace = Reply{}
	var bread string
	for _, g := range groups {
		if slices.Contains(g.D, c.D) {
			bread = icon(g.Icon) + esc(g.Name) + icon("right") + esc(c.Domain)
		}
	}
	speed := ""
	for _, v := range []string{"0.25", "0.5", "1", "2", "4", "8"} {
		speed += opt(v, v+"×", v == "1")
	}
	controls := `<div class="controls">` + btn("play", "Play", "play", "solid") + btn("prev", "Previous step", "prev", "icon") + btn("next", "Next step", "next", "icon") + btn("reset", "Rewind", "reset", "icon") + `<input type="range" id="scrub" min="0" max="1" value="0" aria-label="Timeline"><span class="track" id="position"></span><select aria-label="Playback speed" id="speed">` + speed + "</select></div>"
	heading := sprint(`<div class="bread">%s</div><div class="spread intro"><div class="title"><h1>%s</h1><span class="badge b%d">%s</span></div><div class="tools">%s%s</div></div><p class="sub">%s</p>`, bread, esc(c.Title), c.Level, []string{"Custom", "Basic", "Intermediate", "Advanced"}[c.Level], btn("compare", "Compare", "compare", ""), btn("export", "Export", "download", ""), esc(choose(c.ID == 1, "Share CPU time across processes in fixed time slices.", c.Question)))
	chart := panel(choose(cpu(), "Execution timeline", "Simulation trace"), "chart", `<div id="legend"></div><div class="chart" id="chart"><svg></svg></div>`+controls, `<span class="live" id="step">Computing…</span>`)
	note := esc(c.Note)
	if note == "" || c.ID == 0 {
		note = "Inspect " + esc(strings.Join(c.Metrics, ", ")) + "."
	}
	put("main", heading+`<div id="failure" role="alert" class="error"></div><div class="layout"><div class="column">`+chart+`<div class="stats" id="stats"></div><div id="state"></div><div id="details"></div></div><div class="column"><section class="panel settings"><div class="panelhead"><h2>`+icon("adjust")+"Configuration</h2>"+btn("defaults", "Reset", "reset", "smallbtn")+`</div><div class="pad" id="form"></div></section>`+panel("Model notes", "help", `<div class="pad"><p class="small">`+note+`</p><p class="note">`+esc(c.Goal)+` Select a point on the chart to inspect its state.</p></div>`, "")+`<div class="backend" id="backend"></div></div></div>`)
	setup()
	execute(true, 0)
}
func fields(vals []string, prefix string) string {
	out := ""
	for i, o := range current.Inputs {
		id := prefix + "p" + str(i)
		label := `<label for="` + id + `">` + esc(o.Name) + "</label>"
		v := esc(vals[i])
		if o.Text && cpu() && prefix == "" && (o.Name == "CPU bursts" || o.Name == "Arrival times") {
			continue
		}
		out += `<div class="field">`
		switch {
		case len(o.Opts) > 0:
			out += label + `<select id="` + id + `">`
			for j, name := range o.Opts {
				out += opt(str(j), name, atoi(v) == j)
			}
			out += "</select>"
		case o.Text:
			out += label + `<textarea rows="2" maxlength="600" id="` + id + `">` + v + "</textarea>"
		default:
			attrs := sprint(`min="%g" max="%g" step="%g" value="%s"`, o.L, o.H, o.Step, v)
			out += sprint(`<div class="spread">%s<input aria-label="%s value" type="number" id="%sn" %s></div><input type="range" id="%s" aria-label="%s" %s style="--pos:%.3f%%">`, label, esc(o.Name), id, attrs, id, esc(o.Name), attrs, 100*(realNum(vals[i])-o.L)/(o.H-o.L))
		}
		out += "</div>"
	}
	return out
}
func jobIndex() int { return 1 + B(current.ID == 1) }
func setup() {
	out := fields(params, "")
	if cpu() {
		j := jobIndex()
		a, b := seq(params[j]), seq(params[j+1])
		out += `<div class="divider"></div><div class="proc muted"><span>Process</span><span>Arrival</span><span>Burst</span></div>`
		for i, v := range a {
			out += sprint(`<div class="proc">%s<input aria-label="P%d arrival" id="a-%d" type="number" min="0" max="60" value="%d"><input aria-label="P%d burst" id="b-%d" type="number" min="1" max="30" value="%d">`, pid(i), i+1, i, at(b, i), i+1, i, v)
			if len(a) > 1 {
				out += btn("del-"+str(i), "Remove P"+str(i+1), "x", "icon")
			}
			out += "</div>"
		}
		if len(a) < 8 {
			out += btn("newjob", "Add process", "plus", "full")
		}
	}
	if current.ID == 44 || current.ID == 45 {
		out += `<label><input type="checkbox" id="gpu" ` + choose(gpuEnabled, "checked", "") + `> Use WebGPU when available</label>`
	}
	put("form", out)
}
func editJobs(del int) {
	j := jobIndex()
	n := len(seq(params[j]))
	var a, b []string
	for i := range n {
		if del == i {
			continue
		}
		aa, bb := value("a-"+str(i)), value("b-"+str(i))
		if !by("a-"+str(i)).Call("checkValidity").Bool() || !by("b-"+str(i)).Call("checkValidity").Bool() || aa == "" || bb == "" {
			say("failure", "Use whole numbers for arrival (0–60) and burst (1–30).")
			pause()
			version++
			return
		}
		a = append(a, aa)
		b = append(b, bb)
	}
	if del == -1 && n < 8 {
		a = append(a, "0")
		b = append(b, "4")
	}
	params[j], params[j+1] = strings.Join(b, ", "), strings.Join(a, ", ")
	if del != -2 {
		setup()
	}
	execute(false, 75)
}
func execute(first bool, ms int) {
	trace = Reply{}
	pause()
	if debounce != nil {
		debounce.Stop()
	}
	version++
	k := version
	say("failure", "")
	say("step", "Computing…")
	for _, id := range []string{"play", "compare", "export"} {
		by(id).Set("disabled", true)
	}
	c := current
	q := Request{ID: c.ID, P: slices.Clone(params), Raw: c.Raw, GPU: gpuEnabled}
	debounce = time.AfterFunc(time.Duration(ms)*time.Millisecond, func() {
		if k != version {
			return
		}
		t := now()
		run := newRun(c, q.P)
		a := ask(q)
		rec := now()
		if k != version {
			return
		}
		trace = a
		if a.Error != "" {
			say("failure", a.Error)
			say("step", "Check inputs")
			for _, id := range []string{"stats", "state", "legend", "details", "chart", "backend"} {
				put(id, "")
			}
			run.Error = a.Error
			run.Total = now() - t
			track(run)
			return
		}
		n := len(a.Frames)
		pos = n
		if first && c.ID == 1 {
			pos = min(10, n)
		} else if first && c.ID == 233 {
			pos = div(n, 2)
		}
		by("scrub").Set("max", n)
		put("legend", choose(cpu(), "", legend(c.Metrics)))
		rows := ""
		for j, s := range a.Stats {
			rows += row(esc(c.Metrics[j]), mv(s[0]), mv(s[1]), mv(s[2]), mv(a.Frames[n-1].M[j]))
		}
		put("details", panel("Metric summary", "dashboard", table([]string{"Metric", "Minimum", "Mean", "Maximum", "Final"}, rows), ""))
		paint(true)
		by("chart").Call("getBoundingClientRect")
		run.finish(c, a, t, rec, now())
		lastRun = run
		track(run)
		put("backend", icon("bolt")+"Local · "+esc(a.Backend)+" · "+choose(a.Hit, "Cached · ", "")+mv(run.Total)+" ms")
		for _, id := range []string{"play", "compare", "export"} {
			by(id).Set("disabled", false)
		}
	})
}
func pause() {
	if playback != nil {
		playback.Stop()
	}
	playing = false
	if b := by("play"); b.Truthy() {
		b.Set("ariaLabel", "Play")
		b.Set("title", "Play")
		put("play", icon("play")+"Play")
	}
}
func seek(v int) { pause(); pos = clip(v, 0, len(trace.Frames)); paint(false) }
func toggle() {
	if playing {
		pause()
		return
	}
	if len(trace.Frames) == 0 {
		return
	}
	if pos == len(trace.Frames) {
		seek(0)
	}
	playing = true
	put("play", icon("pause")+"Pause")
	by("play").Set("ariaLabel", "Pause")
	by("play").Set("title", "Pause")
	tick()
}
func tick() {
	playback = time.AfterFunc(time.Duration(500/realNum(value("speed")))*time.Millisecond, func() {
		if !playing {
			return
		}
		pos++
		paint(false)
		if pos >= len(trace.Frames) {
			pause()
		} else {
			tick()
		}
	})
}
