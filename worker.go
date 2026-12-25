package main

import (
	_ "embed"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"math"
	"slices"
	"strings"
	"sync"
	"syscall/js"
	"time"
)

func now() float64 { return G.Get("performance").Call("now").Float() }
func encode(x any) string {
	b, err := json.Marshal(x)
	if err != nil {
		panic(err)
	}
	return string(b)
}
func function(fn func(js.Value)) js.Func {
	return js.FuncOf(func(this js.Value, args []js.Value) any {
		if len(args) > 0 {
			fn(args[0])
		} else {
			fn(js.Undefined())
		}
		return nil
	})
}
func await(p js.Value) js.Value {
	type result struct {
		v   js.Value
		bad bool
	}
	c := make(chan result, 1)
	ok := function(func(v js.Value) { c <- result{v, false} })
	bad := function(func(v js.Value) { c <- result{v, true} })
	defer ok.Release()
	defer bad.Release()
	p.Call("then", ok, bad)
	r := <-c
	if r.bad {
		panic(G.Get("String").Invoke(r.v).String())
	}
	return r.v
}

//go:embed lanes.wgsl
var shader string
var device, pipeline js.Value

func gpuMap(id, x, y int) (result []int) {
	defer func() {
		if recover() != nil {
			device = js.Undefined()
			result = nil
		}
	}()
	if !device.Truthy() {
		gpu := G.Get("navigator").Get("gpu")
		if !gpu.Truthy() {
			return nil
		}
		adapter := await(gpu.Call("requestAdapter"))
		if !adapter.Truthy() {
			return nil
		}
		device = await(adapter.Call("requestDevice"))
		module := device.Call("createShaderModule", obj{"code": shader})
		pipeline = await(device.Call("createComputePipelineAsync", obj{"layout": "auto", "compute": obj{"module": module, "entryPoint": "main"}}))
	}
	buf := device.Call("createBuffer", obj{"size": 140, "usage": 140})
	defer buf.Call("destroy")
	out := device.Call("createBuffer", obj{"size": 128, "usage": 9})
	defer out.Call("destroy")
	q := device.Get("queue")
	q.Call("writeBuffer", buf, 128, G.Get("Uint32Array").New([]any{x, y, id}))
	enc := device.Call("createCommandEncoder")
	pass := enc.Call("beginComputePass")
	pass.Call("setPipeline", pipeline)
	pass.Call("setBindGroup", 0, device.Call("createBindGroup", obj{"layout": pipeline.Call("getBindGroupLayout", 0), "entries": []any{obj{"binding": 0, "resource": obj{"buffer": buf}}}}))
	pass.Call("dispatchWorkgroups", 1)
	pass.Call("end")
	enc.Call("copyBufferToBuffer", buf, 0, out, 0, 128)
	q.Call("submit", []any{enc.Call("finish")})
	await(out.Call("mapAsync", 1))
	defer out.Call("unmap")
	result = intsFromJS(G.Get("Uint32Array").New(out.Call("getMappedRange")), 32)
	for i, v := range result {
		if v != choose(id == 44, (i*x+y)/8, i*(x+y)%32) {
			return nil
		}
	}
	return
}

type Request struct {
	ID                int
	P                 []string
	Raw               string
	GPU, Fresh, Check bool
	Token             int
}
type Payload struct {
	Frames []Frame
	Stats  [][3]float64
}
type Reply struct {
	Token                          int
	Error, Backend                 string
	Hit                            bool
	Compute, Worker, GPUTime, Init float64
	Bytes                          int
	Payload
}

func stats(a []Frame) [][3]float64 {
	n := len(a)
	out := make([][3]float64, len(a[0].M))
	v := G.Get("Uint8Array").New(rust.Get("memory").Get("buffer"), rust.Call("ptr"), (n+3)*8)
	b := make([]byte, n*8)
	for j := range out {
		for i, fr := range a {
			binary.LittleEndian.PutUint64(b[8*i:], math.Float64bits(fr.M[j]))
		}
		js.CopyBytesToJS(v, b)
		rust.Call("stats", n)
		res := make([]byte, 24)
		js.CopyBytesToGo(res, v.Call("subarray", n*8))
		for i := range 3 {
			out[j][i] = math.Float64frombits(binary.LittleEndian.Uint64(res[i*8:]))
		}
	}
	return out
}

type cacheItem struct{ key, data, backend string }

var cache []cacheItem
var cacheBytes int

func compute(q Request) (reply Reply, data string) {
	start := now()
	reply.Token = q.Token
	defer func() {
		if v := recover(); v != nil {
			reply.Error = str(v)
		}
		reply.Worker = now() - start
		reply.Bytes = len(data)
	}()
	key := encode([]any{q.ID, q.P, q.Raw, q.GPU})
	if !q.Check {
		for i, item := range cache {
			if item.key == key {
				cache = slices.Delete(cache, i, i+1)
				cacheBytes -= len(item.data) + len(key)
				if !q.Fresh {
					cache = append(cache, item)
					cacheBytes += len(item.data) + len(key)
					reply.Hit = true
					reply.Backend = item.backend
					return reply, item.data
				}
				break
			}
		}
	}
	initRust()
	reply.Init = now() - start
	var tr []Frame
	var err error
	reply.Backend = "Go + Rust WASM"
	if q.GPU && (q.ID == 44 || q.ID == 45) && len(q.P) == 2 {
		t := now()
		gpu := gpuMap(q.ID, atoi(q.P[0]), atoi(q.P[1]))
		reply.GPUTime = now() - t
		if gpu != nil {
			reply.Backend = "WebGPU + WASM"
		} else {
			reply.Backend = "CPU fallback · WASM"
		}
		tr, err = simulate(q.ID, q.P, gpu)
	} else if q.Raw != "" {
		m, why := manifest(q.Raw, q.Check)
		if why != nil {
			panic(why)
		}
		tr, err = m.run(q.P)
	} else {
		tr, err = simulate(q.ID, q.P, nil)
	}
	if err != nil {
		panic(err)
	}
	s := stats(tr)
	reply.Compute = now() - start - reply.Init
	if !q.Check {
		data = encode(Payload{tr, s})
		size := len(data) + len(key)
		if size <= 8<<20 {
			for len(cache) >= 24 || cacheBytes+size > 8<<20 {
				cacheBytes -= len(cache[0].data) + len(cache[0].key)
				cache = slices.Delete(cache, 0, 1)
			}
			cache = append(cache, cacheItem{key, data, reply.Backend})
			cacheBytes += size
		}
	}
	return
}
func workerMain() {
	c := make(chan Request, 128)
	G.Set("onmessage", function(func(ev js.Value) {
		var q Request
		json.Unmarshal([]byte(ev.Get("data").String()), &q)
		select {
		case c <- q:
		default:
			G.Call("postMessage", []any{encode(Reply{Token: q.Token, Error: "Worker queue is full"}), ""})
		}
	}))
	G.Call("postMessage", "ready")
	for q := range c {
		a, b := compute(q)
		G.Call("postMessage", []any{encode(a), b})
	}
}

var worker js.Value
var started = make(chan struct{})
var workerErr string
var pending = map[int]chan Reply{}
var seqNo int
var lock sync.Mutex

func startWorker() {
	fail := func(s string) {
		workerErr = s
		select {
		case <-started:
		default:
			close(started)
		}
		for k, c := range pending {
			delete(pending, k)
			c <- Reply{Error: s}
		}
	}
	defer func() {
		if v := recover(); v != nil {
			fail(str(v))
		}
	}()
	worker = G.Get("Worker").New("boot.js")
	worker.Call("postMessage", G.Get("playgroundModule"))
	worker.Set("onerror", function(func(ev js.Value) { fail("Worker failed to load. Reload this site over HTTP or HTTPS.") }))
	worker.Set("onmessage", function(func(ev js.Value) {
		v := ev.Get("data")
		if v.Type() == js.TypeString {
			if v.String() == "ready" {
				close(started)
			} else {
				fail(strings.TrimPrefix(v.String(), "error:"))
			}
			return
		}
		var a Reply
		json.Unmarshal([]byte(v.Index(0).String()), &a)
		if c := pending[a.Token]; c != nil {
			delete(pending, a.Token)
			if a.Bytes > 0 {
				if err := json.Unmarshal([]byte(v.Index(1).String()), &a.Payload); err != nil {
					a.Error = err.Error()
				}
			}
			c <- a
		}
	}))
}
func ask(q Request) (a Reply) {
	defer func() {
		if x := recover(); x != nil {
			a.Error = fmt.Sprint(x)
		}
	}()
	select {
	case <-started:
	case <-time.After(30 * time.Second):
		panic("WebAssembly startup timed out")
	}
	if workerErr != "" {
		panic(workerErr)
	}
	lock.Lock()
	seqNo++
	q.Token = seqNo
	lock.Unlock()
	c := make(chan Reply, 1)
	pending[q.Token] = c
	defer delete(pending, q.Token)
	worker.Call("postMessage", encode(q))
	select {
	case v := <-c:
		return v
	case <-time.After(30 * time.Second):
		panic("Simulation timed out. Reload to restart the worker.")
	}
}
func main() {
	if G.Get("document").IsUndefined() {
		workerMain()
	} else {
		ui()
		select {}
	}
}
