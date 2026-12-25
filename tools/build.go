// Run from the repository root with go run ./tools [test|serve].
package main

import (
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

func check(err error) {
	if err != nil {
		panic(err)
	}
}
func run(wasm bool, cmd string, args ...string) {
	c := exec.Command(cmd, args...)
	c.Stderr = os.Stderr
	c.Stdout = os.Stdout
	if wasm {
		c.Env = append(os.Environ(), "GOOS=js", "GOARCH=wasm")
	}
	check(c.Run())
}
func main() {
	mode := "build"
	if len(os.Args) > 1 {
		mode = os.Args[1]
	}
	if mode == "serve" {
		fmt.Println("Open http://127.0.0.1:8080")
		check(http.ListenAndServe("127.0.0.1:8080", http.FileServer(http.Dir("docs"))))
		return
	}
	dir := filepath.Join(runtime.GOROOT(), "lib", "wasm")
	run(false, "rustc", "--edition=2021", "--target", "wasm32-unknown-unknown", "--crate-type=cdylib", "-C", "opt-level=3", "-C", "panic=abort", "-C", "strip=symbols", "native/kernel.rs", "-o", "native/kernel.wasm")
	if mode == "test" {
		run(true, "go", "test", "-buildvcs=false", "-count=1", "-exec", filepath.Join(dir, "go_js_wasm_exec"), ".")
		return
	}
	run(true, "go", "build", "-buildvcs=false", "-trimpath", "-ldflags=-s -w", "-o", "docs/app.wasm", ".")
	for target, src := range map[string]string{"docs/wasm_exec.js": filepath.Join(dir, "wasm_exec.js"), "docs/simulator.json": "simulator.json", "docs/GO-LICENSE.txt": filepath.Join(runtime.GOROOT(), "LICENSE")} {
		data, err := os.ReadFile(src)
		check(err)
		check(os.WriteFile(target, data, 0644))
	}
}
