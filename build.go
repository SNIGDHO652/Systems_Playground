// Build the static site and optionally serve it on loopback.
package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"strconv"
	"strings"
)

func must(err error) {
	if err != nil {
		panic(err)
	}
}
func main() {
	if len(os.Args) > 1 && os.Args[1] == "serve" {
		fmt.Println("http://127.0.0.1:8080")
		must(http.ListenAndServe("127.0.0.1:8080", http.FileServer(http.Dir("docs"))))
		return
	}
	files, err := os.ReadDir("docs/models")
	must(err)
	var all []byte
	for _, f := range files {
		if strings.HasSuffix(f.Name(), ".js") {
			blob, e := os.ReadFile("docs/models/" + f.Name())
			must(e)
			all = append(all, blob...)
			all = append(all, 10)
		}
	}
	must(os.WriteFile("docs/bundle.js", all, 0644))
	data, err := os.ReadFile("catalogue.txt")
	must(err)
	var cat []map[string]any
	var domain, q string
	for _, l := range strings.Split(strings.TrimSpace(string(data)), "\n") {
		a := strings.Split(strings.TrimSpace(l), "|")
		if strings.HasPrefix(l, "# ") {
			domain, q = a[0][2:], a[1]
			continue
		}
		level, err := strconv.Atoi(a[0])
		must(err)
		cat = append(cat, map[string]any{"id": len(cat) + 1, "domain": domain, "question": q, "level": level, "title": a[1], "goal": a[2], "view": a[3], "metric": a[4]})
	}
	if len(cat) != 240 {
		panic("catalogue must contain 240 built-ins")
	}
	js, err := json.Marshal(cat)
	must(err)
	must(os.WriteFile("docs/catalog.js", append([]byte("const catalogue="), js...), 0644))
	run := func(wasm bool, name string, args ...string) {
		c := exec.Command(name, args...)
		if wasm {
			c.Env = append(os.Environ(), "GOOS=js", "GOARCH=wasm")
		}
		c.Stderr = os.Stderr
		must(c.Run())
	}
	run(false, "rustc", "--edition=2021", "--target", "wasm32-unknown-unknown", "--crate-type=cdylib", "-C", "opt-level=3", "-C", "panic=abort", "-C", "strip=symbols", "native/kernel.rs", "-o", "docs/kernel.wasm")
	run(true, "go", "build", "-trimpath", "-ldflags=-s -w", "-o", "docs/models.wasm", "native/models.go")
	raw, err := os.ReadFile(runtime.GOROOT() + "/lib/wasm/wasm_exec.js")
	must(err)
	must(os.WriteFile("docs/wasm_exec.js", raw, 0644))
	fmt.Println("Built", len(cat), "experiments")
}
