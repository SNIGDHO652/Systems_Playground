package main

import (
	"math"
	"slices"
	"strings"
	"syscall/js"
	"time"
)

type Run struct {
	ID       string  `json:"id"`
	At       int64   `json:"at"`
	Lab      any     `json:"lab"`
	Name     string  `json:"name"`
	Params   obj     `json:"params"`
	Metrics  obj     `json:"metrics"`
	Backend  string  `json:"backend"`
	Error    string  `json:"error,omitempty"`
	Total    float64 `json:"total"`
	Compute  float64 `json:"compute"`
	Worker   float64 `json:"worker"`
	Init     float64 `json:"init"`
	Transfer float64 `json:"transfer"`
	GPU      float64 `json:"gpu"`
	Render   float64 `json:"render"`
	Steps    int     `json:"steps"`
	Bytes    int     `json:"bytes"`
	Hit      bool    `json:"hit"`
	Cold     bool    `json:"cold"`
}

var history, filtered []Run
var firstRun = true
var longest float64
var longCount int

func observe() {
	defer func() { recover() }()
	observer := G.Get("PerformanceObserver").New(function(func(v js.Value) {
		a := v.Call("getEntries")
		longCount += a.Length()
		for i := range a.Length() {
			longest = max(longest, a.Index(i).Get("duration").Float())
		}
	}))
	observer.Call("observe", obj{"type": "longtask", "buffered": true})
}
func newRun(l Entry, p []string) Run {
	a := obj{}
	for i, k := range l.Inputs {
		v := p[i]
		if len(k.Opts) > 0 {
			v = k.Opts[atoi(v)]
		}
		a[k.Name] = v
	}
	r := Run{ID: uid(), At: time.Now().UnixMilli(), Lab: l.Key, Name: l.Title, Params: a, Cold: firstRun}
	firstRun = false
	return r
}
func (r *Run) finish(l Entry, a Reply, t, rec, end float64) {
	r.Total = end - t
	r.Compute = a.Compute
	r.Worker = a.Worker
	r.Init = a.Init
	r.Transfer = max(0., rec-t-a.Worker)
	r.GPU = a.GPUTime
	r.Render = end - rec
	r.Bytes = a.Bytes
	r.Steps = len(a.Frames)
	r.Hit = a.Hit
	r.Backend = a.Backend
	r.Metrics = obj{}
	for j, v := range l.Metrics {
		r.Metrics[v] = a.Frames[r.Steps-1].M[j]
	}
}
func track(r Run) {
	history = append([]Run{r}, history...)
	var del string
	if len(history) > 300 {
		del = history[300].ID
		history = history[:300]
	}
	if db.Truthy() {
		go func() {
			if err := storage("runs", "put", r, nil); err != nil {
				toast("Could not save run history.")
			}
			if del != "" {
				storage("runs", "delete", del, nil)
			}
		}()
	}
}
func dashboard() {
	seen := map[string]bool{}
	ops := opt("", "All simulators", true)
	for _, r := range history {
		k := str(r.Lab)
		if !seen[k] {
			ops += opt(k, r.Name, false)
			seen[k] = true
		}
	}
	put("main", `<div class="dashboard"><div class="spread intro"><h1>Performance dashboard</h1><div class="tools">`+btn("bench", "Benchmark", "bolt", "")+btn("report", "Export runs", "download", "")+`</div></div><p class="sub">Last 300 primary simulations in this browser. Playback, comparisons and benchmark trials are excluded.</p><div class="tools"><select aria-label="Simulator filter" id="labfilter">`+ops+`</select><select aria-label="Run filter" id="hitfilter"><option>All runs</option><option>Fresh computations</option><option>Cache hits</option><option>Failures</option><option>First run</option><option>Warm worker</option></select><select aria-label="Time range" id="rangefilter"><option>All time</option><option>Last hour</option><option>Last 24 hours</option></select>`+btn("clear", "Clear history", "", "")+`</div><div id="reportView"></div></div>`)
	report()
}
func quantile(a []float64, p int) float64 {
	if len(a) == 0 {
		return 0
	}
	return a[max(0, div(len(a)*p, 100)-1)]
}
func avg(a []float64) float64 {
	s := 0.
	for _, v := range a {
		s += v
	}
	return s / f(max(len(a), 1))
}
func distribution(a []float64) []string {
	if len(a) == 0 {
		return []string{"—", "—", "—", "—", "—", "—"}
	}
	b := slices.Clone(a)
	slices.Sort(b)
	return []string{mv(b[0]), mv(avg(b)), mv(quantile(b, 50)), mv(quantile(b, 95)), mv(quantile(b, 99)), mv(b[len(b)-1])}
}
func report() {
	kind := by("hitfilter").Get("selectedIndex").Int()
	hours := []int64{0, 1, 24}[by("rangefilter").Get("selectedIndex").Int()]
	lab := value("labfilter")
	filtered = nil
	var series [11][]float64
	hits, bad, gpuRuns, freshSteps := 0, 0, 0, 0
	freshMS := 0.
	var rows strings.Builder
	for _, r := range history {
		if lab != "" && str(r.Lab) != lab || hours > 0 && time.Now().UnixMilli()-r.At > hours*3600000 || ![]bool{true, r.Error == "" && !r.Hit, r.Hit, r.Error != "", r.Cold, !r.Cold && !r.Hit && r.Error == ""}[kind] {
			continue
		}
		i := len(filtered)
		filtered = append(filtered, r)
		if r.Error != "" {
			bad++
		} else {
			hits += B(r.Hit)
			if !r.Hit {
				gpuRuns += B(strings.Contains(r.Backend, "WebGPU"))
				freshSteps += r.Steps
				freshMS += r.Compute
			}
			for j, n := range []float64{r.Total, r.Compute, r.Worker, r.Init, r.Transfer, r.Render, r.GPU, f(r.Bytes) / 1024, f(r.Steps), 1000 * f(r.Steps) / math.Max(.001, r.Total), max(0., r.Worker-r.Compute-r.Init)} {
				series[j] = append(series[j], n)
			}
		}
		rows.WriteString(row(btn("run-"+str(i), r.Name, "", "smallbtn"), esc(G.Get("Date").New(f(int(r.At))).Call("toLocaleString").String()), choose(r.Error != "", "Failed", choose(r.Hit, "Cache", "Fresh")), str(r.Steps), mv(r.Compute), mv(r.Render), mv(r.Total), esc(r.Backend)))
	}
	labels := []string{"End to end · ms", "Compute · ms", "Worker · ms", "Rust init · ms", "Round trip overhead · ms", "Render + layout · ms", "GPU path · ms", "Trace · KiB", "Steps", "Steps / second", "Worker overhead · ms"}
	stats, breakdown := "", ""
	for j, a := range series {
		v := distribution(a)
		breakdown += row(append([]string{labels[j]}, v...)...)
		if j == 0 {
			slices.Reverse(a)
			stats = stat("Runs", str(len(filtered)), "", spark(a, 0)) + stat("Median latency", v[2], "ms", "") + stat("p95 latency", v[3], "ms", "") + stat("p99 latency", v[4], "ms", "") + stat("Cache hit rate", mv(pct(hits, len(a))), "%", "") + stat("Failed runs", str(bad), "", "")
		}
	}
	body := `<div class="stats">` + stats + "</div>"
	if len(series[0]) > 0 {
		rate := "—"
		if freshMS > 0 {
			rate = mv(1000 * f(freshSteps) / freshMS)
		}
		body += `<p class="note">` + str(gpuRuns) + " WebGPU runs · " + rate + " fresh steps per second of compute</p>"
		body += panel("Latency by run", "chart", `<div class="pad"><div class="trend">`+spark(series[0], 1)+`</div><small>Oldest to newest · wall time in milliseconds</small></div>`, "")
	}
	body += panel("Performance distribution", "time", table([]string{"Successful runs", "Min", "Mean", "p50", "p95", "p99", "Max"}, breakdown)+`<p class="pad small">Compute includes GPU setup and readback when used. Worker includes compute and serialization. Round trip overhead includes queuing, startup and decoding. Render ends after layout. Timings overlap.</p>`, "") + pageMetrics()
	if rows.Len() == 0 {
		rows.WriteString(`<tr><td colspan="8">No matching runs. Open a simulator or change the filters.</td></tr>`)
	}
	put("reportView", body+panel("Run history", "table", table([]string{"Simulator", "Time", "Mode", "Steps", "Compute ms", "Render ms", "Total ms", "Engine"}, rows.String()), ""))
}
func pageMetrics() string {
	p := G.Get("performance")
	nav := p.Call("getEntriesByType", "navigation")
	paint := p.Call("getEntriesByName", "first-contentful-paint")
	read := func(a js.Value, k string) string {
		if a.Length() > 0 {
			if v := a.Index(0).Get(k); v.Truthy() {
				return mv(v.Float()) + " ms"
			}
		}
		return "—"
	}
	a := row("Time to first byte", read(nav, "responseStart")) + row("First contentful paint", read(paint, "startTime")) + row("DOM ready", read(nav, "domContentLoadedEventEnd")) + row("Load complete", read(nav, "loadEventEnd")) + row("Long tasks observed", str(longCount)) + row("Longest task", choose(longest > 0, mv(longest)+" ms", "—"))
	res := p.Call("getEntriesByType", "resource")
	bytes, decoded, slow := 0., 0., 0.
	for i := range res.Length() {
		v := res.Index(i)
		bytes += v.Get("transferSize").Float()
		decoded += v.Get("decodedBodySize").Float()
		slow = max(slow, v.Get("duration").Float())
	}
	heap := "—"
	if m := p.Get("memory"); m.Truthy() {
		heap = mv(m.Get("usedJSHeapSize").Float()/(1<<20)) + " MiB"
	}
	b := row("Page requests", str(res.Length())) + row("Transferred", mv(bytes/1024)+" KiB") + row("Decoded", mv(decoded/1024)+" KiB") + row("Slowest resource", mv(slow)+" ms") + row("Logical processors", str(G.Get("navigator").Get("hardwareConcurrency").Int())) + row("JS heap estimate", heap)
	return `<div class="cards">` + panel("Page load", "time", table([]string{"This session", "Value"}, a), "") + panel("Page resources", "network", table([]string{"This session", "Value"}, b), "") + "</div>"
}
func benchmark() {
	s := ""
	for i, v := range entries() {
		s += opt(str(i), v.Title, v.Key == current.Key)
	}
	modal("Worker benchmark", `<p>One warm-up at default settings, followed by timed worker round trips. Chart rendering is excluded.</p><label class="field">Simulator<select id="benchLab">`+s+`</select></label><div class="cards"><label class="field">Trials<select id="benchN"><option>10</option><option selected>30</option><option>100</option></select></label><label class="field">Mode<select id="benchMode"><option>Fresh vs cached</option><option>Fresh only</option><option>Cached only</option></select></label></div>`+btn("startBench", "Start benchmark", "bolt", "solid")+`<div id="benchView"></div>`, true)
}

var trials []obj

func runBench() {
	el := by("startBench")
	el.Set("disabled", true)
	defer el.Set("disabled", false)
	c := entries()[atoi(value("benchLab"))]
	n := atoi(value("benchN"))
	mode := by("benchMode").Get("selectedIndex").Int()
	q := Request{ID: c.ID, Raw: c.Raw, GPU: gpuEnabled, P: c.defaults()}
	if a := ask(q); a.Error != "" {
		say("benchView", a.Error)
		return
	}
	trials = nil
	rows := ""
	for j := 1; j <= 2; j++ {
		if mode != 0 && mode != j {
			continue
		}
		q.Fresh = j == 1
		var times, comp []float64
		for i := range n {
			if !el.Get("isConnected").Bool() || !by("modal").Get("open").Bool() {
				return
			}
			say("benchView", sprint("%s · %d / %d", choose(q.Fresh, "Fresh", "Cached"), i+1, n))
			start := now()
			a := ask(q)
			total := now() - start
			if a.Error != "" {
				say("benchView", a.Error)
				return
			}
			if !q.Fresh && !a.Hit {
				say("benchView", "Trace exceeds the cache budget. Choose fresh trials.")
				return
			}
			times = append(times, total)
			comp = append(comp, a.Compute)
			trials = append(trials, obj{"name": c.Title, "cached": a.Hit, "compute_ms": a.Compute, "round_trip_ms": total, "bytes": a.Bytes, "engine": a.Backend})
		}
		for k, v := range [][]float64{times, comp} {
			rows += row(append([]string{choose(q.Fresh, "Fresh", "Cached") + " · " + choose(k == 0, "round trip", "compute")}, distribution(v)...)...)
		}
	}
	put("benchView", table([]string{"Time in ms", "Min", "Mean", "p50", "p95", "p99", "Max"}, rows)+btn("benchSave", "Export trials", "download", ""))
}
