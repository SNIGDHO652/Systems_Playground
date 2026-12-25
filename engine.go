package main

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"math"
	"regexp"
	"strconv"
	"strings"
	"syscall/js"
)

//go:embed catalog.json
var catBytes []byte

//go:embed native/kernel.wasm
var kernel []byte

type Input struct {
	Name       string
	V          any
	L, H, Step float64
	Opts       []string
	Text       bool
}
type Lab struct {
	ID, Level                           int
	Domain, Title, Goal, Question, Note string
	Inputs                              []Input
	Metrics                             []string
}

func (l Lab) defaults() []string {
	a := []string{}
	for _, v := range l.Inputs {
		a = append(a, str(v.V))
	}
	return a
}

var catalog []Lab

func init() {
	if err := json.Unmarshal(catBytes, &catalog); err != nil {
		panic(err)
	}
}

type Frame struct {
	Text  string    `json:"text"`
	M     []float64 `json:"m"`
	State []string  `json:"state,omitempty"`
	Lanes []int     `json:"lanes,omitempty"`
}
type Model struct {
	ID    int
	P     []string
	Trace []Frame
	state []string
	lanes []int
	seed  uint32
	gpu   []int
}

var G = js.Global()
var rust js.Value

func initRust() {
	if rust.Truthy() {
		return
	}
	b := G.Get("Uint8Array").New(len(kernel))
	js.CopyBytesToJS(b, kernel)
	api := G.Get("WebAssembly")
	rust = api.Get("Instance").New(api.Get("Module").New(b)).Get("exports")
}
func rustBuffer(n int) js.Value {
	return G.Get("Int32Array").New(rust.Get("memory").Get("buffer"), rust.Call("schedule_ptr"), n)
}
func intsFromJS(v js.Value, n int) []int {
	b := make([]byte, n*4)
	js.CopyBytesToGo(b, G.Get("Uint8Array").New(v.Get("buffer"), v.Get("byteOffset"), len(b)))
	a := make([]int, n)
	for i := range a {
		j := 4 * i
		a[i] = int(int32(uint32(b[j]) | uint32(b[j+1])<<8 | uint32(b[j+2])<<16 | uint32(b[j+3])<<24))
	}
	return a
}

var sprint = fmt.Sprintf

func str(v ...any) string { return fmt.Sprint(v...) }
func f(v int) float64     { return float64(v) }
func B(v bool) int {
	if v {
		return 1
	}
	return 0
}
func abs(x int) int            { return max(x, -x) }
func div(n, d int) int         { return (n + d - 1) / d }
func ratio(n, d int) float64   { return f(n) / f(max(1, d)) }
func pct(n, d int) float64     { return 100 * ratio(n, d) }
func clip(n, l, h int) int     { return min(h, max(n, l)) }
func atoi(s string) int        { x, _ := strconv.Atoi(s); return x }
func realNum(s string) float64 { x, _ := strconv.ParseFloat(s, 64); return x }
func bin(n, w int) string      { return sprint("%0*b", w, n&((1<<w)-1)) }
func choose[T any](ok bool, a, b T) T {
	if ok {
		return a
	}
	return b
}
func rng(s *uint32) float64      { *s = *s*1664525 + 1013904223; return float64(*s) / 4294967296 }
func (r *Model) random() float64 { return rng(&r.seed) }
func sum(a []int) int {
	s := 0
	for _, x := range a {
		s += x
	}
	return s
}
func high(a []int) int {
	s := 0
	for _, x := range a {
		s = max(x, s)
	}
	return s
}
func series(n int, fn func(int) int) []int {
	v := make([]int, n)
	for i := range v {
		v[i] = fn(i)
	}
	return v
}

var digits = regexp.MustCompile("[0-9]+")

func seq(s string) []int {
	a := []int{}
	for _, v := range digits.FindAllString(s, 64) {
		n, err := strconv.Atoi(v)
		if err != nil {
			n = 999
		}
		a = append(a, min(999, n))
	}
	if len(a) == 0 {
		return []int{0}
	}
	return a
}
func at(a []int, i int) int {
	if i >= 0 && i < len(a) {
		return a[i]
	}
	return 0
}
func (r *Model) args() (int, int, int, int, int) {
	var a [4]int
	for i, v := range r.P {
		if i < 4 && !catalog[r.ID-1].Inputs[i].Text {
			a[i] = atoi(v)
		}
	}
	return r.ID, a[0], a[1], a[2], a[3]
}
func (r *Model) detail(v ...any) {
	for _, x := range v {
		r.state = append(r.state, str(x))
	}
}
func (r *Model) list(v []int) {
	for _, x := range v {
		r.detail(x)
	}
}
func (r *Model) e(s string, vals ...any) {
	m := make([]float64, len(vals))
	for i, v := range vals {
		switch x := v.(type) {
		case int:
			m[i] = f(x)
		case float64:
			m[i] = math.Floor(x*100+.5) / 100
		case bool:
			m[i] = f(B(x))
		default:
			panic("Invalid output type")
		}
		if math.IsNaN(m[i]) || math.IsInf(m[i], 0) {
			panic("Undefined output")
		}
	}
	if len(r.Trace) >= 3000 {
		panic("Too many steps")
	}
	r.Trace = append(r.Trace, Frame{s, m, r.state, r.lanes})
	r.state = nil
	r.lanes = nil
}
func (r *Model) sweep(i int, v ...any) {
	r.e(sprint("%s = %d", catalog[r.ID-1].Inputs[0].Name, i), v...)
}
func validateParams(l Lab, p []string) error {
	if len(p) != len(l.Inputs) {
		return fmt.Errorf("Check parameter count")
	}
	for i, o := range l.Inputs {
		if o.Text {
			if len(p[i]) > 600 || strings.TrimSpace(p[i]) == "" {
				return fmt.Errorf("Enter a value for %s", o.Name)
			}
			continue
		}
		v, err := strconv.ParseFloat(p[i], 64)
		lo, hi := o.L, o.H
		if len(o.Opts) > 0 {
			lo = 0
			hi = f(len(o.Opts) - 1)
		}
		if err != nil || math.IsNaN(v) || v < lo || v > hi || o.Step < 1 && len(o.Opts) > 0 && v != math.Trunc(v) {
			return fmt.Errorf("Check %s (%g–%g)", o.Name, lo, hi)
		}
		if o.Step >= 1 || len(o.Opts) > 0 {
			if _, err := strconv.Atoi(p[i]); err != nil {
				return fmt.Errorf("%s requires an integer", o.Name)
			}
		}
	}
	return nil
}
func simulate(id int, p []string, gpu []int) (frames []Frame, err error) {
	defer func() {
		if x := recover(); x != nil {
			err = fmt.Errorf("Check the input for simulation %d. %v", id, x)
		}
	}()
	initRust()
	if id < 1 || id > len(catalog) {
		return nil, fmt.Errorf("Unknown model")
	}
	if err = validateParams(catalog[id-1], p); err != nil {
		return
	}
	r := Model{ID: id, P: p, seed: 12345, gpu: gpu}
	switch {
	case id <= 10:
		r.schedule()
	case id <= 30:
		r.memory()
	case id <= 50:
		r.parallel()
	case id <= 80:
		r.cpu()
	case id <= 110:
		r.system()
	case id <= 140:
		r.program()
	case id <= 170 || id == 212:
		r.services()
	case id <= 190:
		r.distributed()
	default:
		r.infrastructure()
	}
	if len(r.Trace) == 0 {
		panic("Empty trace")
	}
	for _, v := range r.Trace {
		if len(v.M) != len(catalog[id-1].Metrics) {
			panic("Metric count")
		}
	}
	return r.Trace, nil
}
