package main

import (
	"encoding/json"
	"math"
	"slices"
	"strings"
	"syscall/js"
	"time"
)

func navigate(id string) {
	if G.Get("location").Get("hash").String() == "#"+id {
		route()
	} else {
		G.Get("location").Set("hash", id)
	}
}
func ui() {
	startWorker()
	observe()
	json.Unmarshal(icons, &paths)
	doc.Get("body").Set("innerHTML", shell)
	a := doc.Call("querySelectorAll", "[data-i]")
	for i := range a.Length() {
		b := a.Index(i)
		b.Call("insertAdjacentHTML", "afterbegin", icon(b.Get("dataset").Get("i").String()))
	}
	openStore()
	doc.Call("addEventListener", "click", function(click))
	doc.Call("addEventListener", "input", function(input))
	doc.Call("addEventListener", "keydown", function(keydown))
	G.Call("addEventListener", "hashchange", function(func(js.Value) { route() }))
	var resize *time.Timer
	G.Call("addEventListener", "resize", function(func(js.Value) {
		if resize != nil {
			resize.Stop()
		}
		resize = time.AfterFunc(80*time.Millisecond, func() { paint(true) })
	}))
	route()
}
func keydown(ev js.Value) {
	if by("modal").Get("open").Bool() {
		return
	}
	key := ev.Get("key").String()
	el := ev.Get("target")
	if el.Call("closest", "input,textarea,select").Truthy() {
		if key == "Escape" {
			el.Call("blur")
			by("search").Set("value", "")
			tree()
		}
		return
	}
	if ev.Get("ctrlKey").Bool() || ev.Get("metaKey").Bool() || ev.Get("altKey").Bool() {
		return
	}
	if key == "/" {
		ev.Call("preventDefault")
		if G.Get("innerWidth").Int() <= 1020 {
			doc.Get("body").Get("classList").Call("add", "open")
		}
		by("search").Call("focus")
		return
	}
	if dash {
		return
	}
	switch key {
	case " ":
		if !el.Call("closest", "button,summary,a").Truthy() {
			ev.Call("preventDefault")
			toggle()
		}
	case "ArrowLeft":
		seek(pos - 1)
	case "ArrowRight":
		seek(pos + 1)
	}
}
func input(ev js.Value) {
	t := ev.Get("target")
	id := t.Get("id").String()
	v := t.Get("value").String()
	switch id {
	case "search":
		tree()
		return
	case "labfilter", "hitfilter", "rangefilter":
		report()
		return
	case "scrub":
		seek(atoi(v))
		return
	case "gpu":
		gpuEnabled = t.Get("checked").Bool()
		execute(false, 0)
		return
	}
	if strings.HasPrefix(id, "a-") || strings.HasPrefix(id, "b-") {
		editJobs(-2)
		return
	}
	compare := strings.HasPrefix(id, "cp")
	base := strings.TrimPrefix(id, "c")
	if !strings.HasPrefix(base, "p") || len(base) < 2 || base[1] < '0' || base[1] > '9' {
		return
	}
	index := atoi(strings.TrimSuffix(base[1:], "n"))
	o := current.Inputs[index]
	if len(o.Opts) == 0 && !o.Text {
		slider := strings.TrimSuffix(id, "n")
		if id == slider {
			by(slider+"n").Set("value", v)
		} else {
			by(slider).Set("value", v)
		}
		by(slider).Get("style").Call("setProperty", "--pos", mv(100*(realNum(v)-o.L)/(o.H-o.L))+"%")
	}
	if compare {
		say("comparison", "")
		return
	}
	params[index] = v
	execute(false, choose(o.Text, 180, 80))
}
func click(ev js.Value) {
	t := ev.Get("target")
	if a := t.Call("closest", "a"); a.Truthy() {
		doc.Get("body").Get("classList").Call("remove", "open")
		by("modal").Call("close")
		return
	}
	b := t.Call("closest", "button,#chart,#shade")
	if !b.Truthy() {
		return
	}
	id := b.Get("id").String()
	what, k, _ := strings.Cut(id, "-")
	j := atoi(k)
	switch what {
	case "menu":
		doc.Get("body").Get("classList").Call("toggle", "open")
	case "shade":
		doc.Get("body").Get("classList").Call("remove", "open")
	case "chart":
		if len(trace.Frames) > 0 {
			x := ev.Get("clientX").Float() - b.Call("getBoundingClientRect").Get("left").Float() - 56
			seek(int(math.Round(x / (chartW - 79) * f(len(trace.Frames)))))
		}
	case "play":
		toggle()
	case "prev":
		seek(pos - 1)
	case "next":
		seek(pos + 1)
	case "reset":
		seek(0)
	case "defaults":
		params = current.defaults()
		setup()
		execute(false, 0)
	case "newjob":
		editJobs(-1)
	case "del":
		editJobs(j)
	case "export":
		download("trace-"+current.Key+".json", obj{"simulation": current.Title, "parameters": lastRun.Params, "metrics": current.Metrics, "trace": trace.Frames, "performance": lastRun})
	case "compare":
		modal("Compare configurations", `<p>A is the current run. Change the inputs for B to compare final values.</p>`+fields(params, "c")+btn("compareRun", "Run comparison", "compare", "solid")+`<div id="comparison"></div>`, false)
	case "compareRun":
		go compareRun()
	case "help":
		modal("Systems Playground", `<p>Explore 240 simulations across 24 sections. Press <kbd>/</kbd> to search. Use Space to play or pause and the arrow keys to step. Select a chart point to inspect its state.</p><p>Use Compare to test different settings. Export saves the parameters, trace and timing data as JSON. Dashboard shows local measurements. Clear history to delete recorded inputs and results.</p><p>All computation runs in your browser. Adding a GitHub simulator requests its public JSON file. No repository code is executed.</p>`+guide()+btn("example", "Download template", "download", ""), false)
	case "close":
		by("modal").Call("close")
	case "import":
		add(current.D, "")
	case "add":
		add(j, "")
	case "viaFile":
		source(true)
	case "viaGit":
		source(false)
	case "example":
		download("simulator.json", json.RawMessage(sample))
	case "demo", "save":
		go install(what == "demo")
	case "library":
		library()
	case "refresh":
		add(installed[j].D, installed[j].ID)
	case "backup":
		download("simulator.json", installed[j].T)
	case "remove":
		modal("Remove simulator?", `<p>Delete the saved copy of `+esc(installed[j].Entry.Title)+" from this browser?</p>"+btn("confirm-"+str(j), "Remove simulator", "x", "solid"), false)
	case "confirm":
		go remove(installed[j])
	case "bench":
		benchmark()
	case "startBench":
		go runBench()
	case "benchSave":
		download("benchmark.json", trials)
	case "report":
		download("systems-performance.json", obj{"runs": filtered, "session": obj{"long_tasks": longCount, "longest_task_ms": longest}})
	case "run":
		v := filtered[j]
		data, _ := json.MarshalIndent(v, "", "  ")
		modal(v.Name, `<p>Local run details</p><pre>`+esc(string(data))+"</pre>"+btn("rerun-"+str(j), "Replay settings", "play", "solid"), false)
	case "rerun":
		restore(filtered[j])
	case "clear":
		modal("Clear history?", `<p>Delete all run records in this browser? Installed simulators will stay available.</p>`+btn("erase", "Clear all runs", "", "solid"), false)
	case "erase":
		go func() {
			if db.Truthy() {
				if err := storage("runs", "clear", nil, nil); err != nil {
					say("toast", err.Error())
					return
				}
			}
			history = nil
			by("modal").Call("close")
			if dash {
				dashboard()
			}
		}()
	}
}
func compareRun() {
	el := by("compareRun")
	el.Set("disabled", true)
	defer el.Set("disabled", false)
	p := slices.Clone(params)
	for i, o := range current.Inputs {
		id := "cp" + str(i)
		if !o.Text && len(o.Opts) == 0 {
			id += "n"
		}
		p[i] = value(id)
	}
	c, a := current, trace
	say("comparison", "Computing…")
	b := ask(Request{ID: c.ID, Raw: c.Raw, P: p, GPU: gpuEnabled})
	if !el.Get("isConnected").Bool() {
		return
	}
	if b.Error != "" {
		say("comparison", b.Error)
		return
	}
	rows := ""
	for j, name := range c.Metrics {
		x, y := a.Frames[len(a.Frames)-1].M[j], b.Frames[len(b.Frames)-1].M[j]
		rows += row(esc(name), mv(x), mv(y), mv(y-x))
	}
	put("comparison", table([]string{"Metric", "A", "B", "B − A"}, rows))
	by("comparison").Call("scrollIntoView", obj{"block": "nearest"})
}

var replay []string

func restore(r Run) {
	for _, l := range entries() {
		if l.Key != str(r.Lab) {
			continue
		}
		p := l.defaults()
		for i, o := range l.Inputs {
			v, ok := r.Params[o.Name]
			if !ok {
				continue
			}
			s := str(v)
			if j := slices.Index(o.Opts, s); j >= 0 {
				s = str(j)
			}
			p[i] = s
		}
		if err := validateParams(l.Lab, p); err != nil {
			by("modal").Call("close")
			toast(err.Error())
			return
		}
		replay = p
		navigate(l.Key)
		return
	}
	by("modal").Call("close")
	toast("This simulator has been removed.")
}
