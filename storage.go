package main

import (
	"cmp"
	"encoding/json"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"syscall/js"
	"time"
)

type Saved struct {
	ID    string          `json:"id"`
	D     int             `json:"d"`
	T     json.RawMessage `json:"t"`
	URL   string          `json:"url"`
	At    int64           `json:"at"`
	Entry Entry           `json:"-"`
}

var installed []Saved
var db js.Value

func uid() string {
	c := G.Get("crypto")
	if c.Get("randomUUID").Truthy() {
		return c.Call("randomUUID").String()
	}
	a := G.Get("Uint32Array").New(4)
	c.Call("getRandomValues", a)
	return a.Call("join", "-").String()
}
func openStore() {
	defer func() {
		if recover() != nil {
			toast("Site storage unavailable. Run history is temporary and imports require site data.")
		}
	}()
	req := G.Get("indexedDB").Call("open", "systems-playground", 1)
	c := make(chan bool, 2)
	upgrade := function(func(js.Value) {
		for _, s := range []string{"installed", "runs"} {
			req.Get("result").Call("createObjectStore", s, obj{"keyPath": "id"})
		}
	})
	ok := function(func(js.Value) { c <- true })
	bad := function(func(js.Value) { c <- false })
	req.Set("onupgradeneeded", upgrade)
	req.Set("onsuccess", ok)
	req.Set("onerror", bad)
	req.Set("onblocked", bad)
	require(<-c, "Storage blocked")
	upgrade.Release()
	ok.Release()
	bad.Release()
	db = req.Get("result")
	var saved []Saved
	if err := storage("installed", "getAll", nil, &saved); err != nil {
		panic(err)
	}
	slices.SortFunc(saved, func(a, b Saved) int { return cmp.Compare(b.At, a.At) })
	for _, v := range saved {
		if attach(&v) {
			installed = append(installed, v)
		}
	}
	var runs []Run
	if err := storage("runs", "getAll", nil, &runs); err != nil {
		panic(err)
	}
	slices.SortFunc(runs, func(a, b Run) int { return cmp.Compare(b.At, a.At) })
	history = runs[:min(300, len(runs))]
}

var savedID = regexp.MustCompile("^custom-[a-zA-Z0-9-]{1,80}$")

func attach(v *Saved) bool {
	if v.D < 0 || v.D >= 24 || !savedID.MatchString(v.ID) {
		return false
	}
	m, err := manifest(string(v.T), false)
	if err != nil {
		return false
	}
	m.Domain = catalog[v.D*10].Domain
	v.Entry = Entry{m.Lab, v.ID, v.D, string(v.T)}
	return true
}
func storage(name, method string, data, out any) (err error) {
	defer func() {
		if x := recover(); x != nil {
			err = fmt.Errorf("Browser storage. %v", x)
		}
	}()
	require(db.Truthy(), "Enable site data and reload to save changes.")
	tx := db.Call("transaction", name, choose(method == "getAll", "readonly", "readwrite"))
	store := tx.Call("objectStore", name)
	var r js.Value
	if data == nil {
		r = store.Call(method)
	} else {
		r = store.Call(method, G.Get("JSON").Call("parse", encode(data)))
	}
	c := make(chan bool, 1)
	ok := function(func(js.Value) { c <- true })
	bad := function(func(js.Value) { c <- false })
	defer ok.Release()
	defer bad.Release()
	tx.Set("oncomplete", ok)
	tx.Set("onabort", bad)
	if !<-c {
		return fmt.Errorf("Could not save changes. Check available browser storage.")
	}
	if out != nil {
		return json.Unmarshal([]byte(G.Get("JSON").Call("stringify", r.Get("result")).String()), out)
	}
	return nil
}
func download(name string, v any) {
	data, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		toast(err.Error())
		return
	}
	blob := G.Get("Blob").New([]any{string(data)}, obj{"type": "application/json"})
	url := G.Get("URL").Call("createObjectURL", blob)
	a := doc.Call("createElement", "a")
	a.Set("href", url)
	a.Set("download", name)
	a.Call("click")
	time.AfterFunc(time.Second, func() { G.Get("URL").Call("revokeObjectURL", url) })
}

var repoRe = regexp.MustCompile(`(?i)^https://github\.com/([\w-]{1,39})/([\w.-]{1,100})/?$`)

func repoName(s string) string {
	v := repoRe.FindStringSubmatch(strings.TrimSpace(s))
	require(len(v) == 3, "Use a public repository root such as https://github.com/owner/project")
	name := v[2]
	if strings.HasSuffix(strings.ToLower(name), ".git") {
		name = name[:len(name)-4]
	}
	require(strings.Trim(name, ".") != "", "Invalid repository name")
	return v[1] + "/" + name
}
func fetchRepo(name string) string {
	opts := obj{"credentials": "omit", "redirect": "error", "referrerPolicy": "no-referrer", "headers": obj{"Accept": "application/vnd.github.raw+json"}}
	if s := G.Get("AbortSignal"); s.Truthy() && s.Get("timeout").Truthy() {
		opts["signal"] = s.Call("timeout", 12000)
	}
	res := await(G.Call("fetch", "https://api.github.com/repos/"+name+"/contents/simulator.json", opts))
	switch res.Get("status").Int() {
	case 404:
		panic("Public repository or simulator.json missing from the default branch root.")
	case 403, 429:
		panic("GitHub denied access or rate limit reached. Retry later or upload the JSON file.")
	}
	require(res.Get("ok").Bool(), sprint("GitHub returned HTTP %d", res.Get("status").Int()))
	reader := res.Get("body").Call("getReader")
	var b []byte
	for {
		part := await(reader.Call("read"))
		if part.Get("done").Bool() {
			break
		}
		v := part.Get("value")
		if len(b)+v.Length() > 65536 {
			reader.Call("cancel")
			panic("simulator.json exceeds 64 KiB")
		}
		buf := make([]byte, v.Length())
		js.CopyBytesToGo(buf, v)
		b = append(b, buf...)
	}
	return string(b)
}
func modal(title, body string, wide bool) {
	pause()
	m := by("modal")
	m.Set("className", choose(wide, "wide", ""))
	put("modal", `<div class="panelhead"><h2>`+esc(title)+"</h2>"+btn("close", "Close", "x", "icon")+`</div><div class="pad">`+body+"</div>")
	if !m.Get("open").Bool() {
		m.Call("showModal")
	}
	m.Set("scrollTop", 0)
}
func guide() string {
	return `<details><summary>Simulator format and GitHub setup</summary><ol><li>Download the template. Keep the format string and exact field names. Choose a title and description.</li><li>Define 1–8 integer inputs, 1–12 numeric state variables, 2–500 steps and 1–5 metrics. Use unique labels and lowercase identifiers. Each next expression reads the previous state. Metrics read the updated state. The first tick is 1.</li><li>Expressions use prefix arrays, for example <code>["+", "queue", 1]</code>. Operators include + − * / % min max &lt; &gt; = floor ceil abs and if. Use ASCII minus. Limit the expressions to 600 nodes and depth 14.</li><li>Upload a JSON file up to 64 KiB or put <code>simulator.json</code> at the root of a public GitHub repository on its default branch. Paste the repository URL. Only the manifest is read.</li></ol><pre>` + esc(sample) + "</pre></details>"
}

var editing string

func add(section int, old string) {
	editing = old
	options := ""
	for j := range 24 {
		options += opt(str(j), catalog[j*10].Domain, section == j)
	}
	modal(choose(old == "", "Add simulator", "Refresh simulator"), `<label class="field">Section<select id="section">`+options+`</select></label><div class="tabs">`+btn("viaGit", "GitHub repository", "", "solid")+btn("viaFile", "JSON file", "", "")+`</div><div id="source"></div><p>This browser stores a validated copy. Refresh manually to fetch changes. Clearing site data removes saved copies.</p><div class="tools">`+btn("example", "Download template", "download", "")+btn("demo", "Try example", "", "")+"</div>"+guide()+`<div id="importErr" role="alert" class="error"></div>`+btn("save", choose(old == "", "Validate and add", "Validate and replace"), "", "solid"), false)
	local := false
	for _, v := range installed {
		if v.ID == old {
			local = v.URL == ""
		}
	}
	source(local)
}
func source(local bool) {
	by("viaGit").Set("className", choose(local, "", "solid"))
	by("viaFile").Set("className", choose(local, "solid", ""))
	say("importErr", "")
	if local {
		put("source", `<label class="field">Simulator JSON<input id="file" type="file" accept=".json,application/json"></label>`)
	} else {
		put("source", `<label class="field">Repository URL<input id="url" type="url" placeholder="https://github.com/owner/project"></label>`)
		for _, v := range installed {
			if v.ID == editing {
				by("url").Set("value", v.URL)
			}
		}
	}
}
func install(demo bool) {
	old := editing
	d := atoi(value("section"))
	save := by("save")
	if save.Get("disabled").Bool() {
		return
	}
	save.Set("disabled", true)
	say("importErr", "")
	save.Set("textContent", "Validating…")
	defer func() {
		if v := recover(); v != nil && save.Get("isConnected").Bool() {
			say("importErr", str(v)+choose(old != "", " Your existing copy is unchanged.", ""))
			by("importErr").Call("scrollIntoView", obj{"block": "nearest"})
		}
		save.Set("disabled", false)
		save.Set("textContent", choose(old == "", "Validate and add", "Validate and replace"))
	}()
	raw, url := sample, ""
	if !demo {
		if file := by("file"); file.Truthy() {
			files := file.Get("files")
			require(files.Length() > 0, "Choose a .json file.")
			file = files.Index(0)
			require(strings.HasSuffix(strings.ToLower(file.Get("name").String()), ".json"), "Choose a .json file.")
			require(file.Get("size").Float() <= 65536, "File exceeds 64 KiB")
			raw = await(file.Call("text")).String()
		} else {
			name := repoName(value("url"))
			url = "https://github.com/" + name
			raw = fetchRepo(name)
		}
	}
	m, err := manifest(raw, true)
	if err != nil {
		panic(err)
	}
	reply := ask(Request{Raw: raw, Check: true})
	require(reply.Error == "", reply.Error)
	if !save.Get("isConnected").Bool() || !by("modal").Get("open").Bool() {
		return
	}
	for _, v := range installed {
		if v.ID != old && v.D == d && (strings.EqualFold(v.Entry.Title, m.Title) || url != "" && strings.EqualFold(v.URL, url)) {
			panic("Already installed in this section. Refresh it in My simulators.")
		}
	}
	id := old
	if id == "" {
		id = "custom-" + uid()
	}
	v := Saved{ID: id, D: d, T: json.RawMessage(raw), URL: url, At: time.Now().UnixMilli()}
	require(attach(&v), "Invalid simulator")
	if err = storage("installed", "put", v, nil); err != nil {
		panic(err)
	}
	installed = append([]Saved{v}, slices.DeleteFunc(installed, func(x Saved) bool { return x.ID == id })...)
	by("modal").Call("close")
	navigate(id)
	toast("Saved in this browser")
}
func library() {
	s := "<p>Saved in this browser profile. Back up simulators before clearing site data.</p>"
	for i, v := range installed {
		s += `<div class="record"><a class="link" href="#` + esc(v.ID) + `">` + esc(v.Entry.Title) + "</a><small>" + esc(v.Entry.Domain+" · "+choose(v.URL == "", "Local JSON", v.URL)) + `</small><div class="tools">` + btn("refresh-"+str(i), "Refresh", "reset", "") + btn("backup-"+str(i), "Backup", "download", "") + btn("remove-"+str(i), "Remove", "x", "") + "</div></div>"
	}
	if len(installed) == 0 {
		s += "<p>No installed simulators yet.</p>"
	}
	modal("My simulators", s+btn("add-"+str(current.D), "Add simulator", "plus", "solid"), false)
}
func remove(v Saved) {
	if err := storage("installed", "delete", v.ID, nil); err != nil {
		toast(err.Error())
		return
	}
	installed = slices.DeleteFunc(installed, func(x Saved) bool { return x.ID == v.ID })
	if current.Key == v.ID {
		current = entries()[0]
		navigate("1")
	} else {
		tree()
		library()
	}
}
