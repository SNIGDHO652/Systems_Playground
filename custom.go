package main

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"maps"
	"math"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

//go:embed simulator.json
var sample string
var ident = regexp.MustCompile("^[a-z][a-z0-9_]{0,23}$")
var operators = []string{"+", "-", "*", "/", "%", "min", "max", "<", ">", "=", "floor", "ceil", "abs", "if"}

type Manifest struct {
	Lab
	Steps         int
	Names, Keys   []string
	State         map[string]float64
	Next, Outputs []any
}
type obj = map[string]any

func require(ok bool, msg string) {
	if !ok {
		panic(msg)
	}
}
func shape(v any, path string, keys ...string) obj {
	a, ok := v.(obj)
	require(ok, path+" must be an object")
	for _, k := range keys {
		_, ok := a[k]
		require(ok, path+"."+k+" is required")
	}
	for k := range a {
		require(slices.Contains(keys, k), path+"."+k+" is unsupported")
	}
	return a
}
func label(v any, path string, n int) string {
	s, _ := v.(string)
	require(strings.TrimSpace(s) != "" && utf8.RuneCountInString(s) <= n && strings.IndexFunc(s, unicode.IsControl) < 0, sprint("%s needs 1–%d printable characters", path, n))
	return strings.TrimSpace(s)
}
func integer(v any, path string) int {
	x, ok := v.(float64)
	require(ok && math.Abs(x) <= 1e6 && math.Trunc(x) == x, path+" needs an integer within ±1,000,000")
	return int(x)
}
func array(v any, path string, n int) []any {
	a, _ := v.([]any)
	require(len(a) > 0 && len(a) <= n, sprint("%s needs 1–%d entries", path, n))
	return a
}

// Check duplicate keys before unmarshal could overwrite them.
func uniqueJSON(dec *json.Decoder, depth int) {
	require(depth < 32, "JSON nesting is too deep")
	t, err := dec.Token()
	if err != nil {
		panic(err)
	}
	if t == json.Delim('{') || t == json.Delim('[') {
		seen := map[string]bool{}
		for dec.More() {
			if t == json.Delim('{') {
				a, err := dec.Token()
				if err != nil {
					panic(err)
				}
				key := a.(string)
				require(!seen[key], "Duplicate JSON key "+key)
				seen[key] = true
			}
			uniqueJSON(dec, depth+1)
		}
		_, err = dec.Token()
		if err != nil {
			panic(err)
		}
	}
}
func manifest(raw string, strict bool) (m Manifest, err error) {
	defer func() {
		if v := recover(); v != nil {
			err = fmt.Errorf("%v", v)
		}
	}()
	require(len(raw) <= 65536, "simulator.json exceeds 64 KiB")
	var root any
	if err = json.Unmarshal([]byte(raw), &root); err != nil {
		return m, fmt.Errorf("Invalid JSON. %w", err)
	}
	uniqueJSON(json.NewDecoder(strings.NewReader(raw)), 0)
	a := shape(root, "simulator", "format", "title", "description", "steps", "inputs", "state", "next", "metrics")
	require(a["format"] == "systems-playground/1", "format must be systems-playground/1")
	m.Title = label(a["title"], "title", 60)
	m.Note = label(a["description"], "description", 250)
	m.Question = m.Note
	m.Steps = integer(a["steps"], "steps")
	require(m.Steps >= 2 && m.Steps <= 500, "steps must be 2–500")
	names := map[string]bool{"tick": true}
	add := func(k string) {
		require(ident.MatchString(k) && k != "constructor" && !names[k], "Use a unique lowercase identifier for "+k)
		names[k] = true
	}
	used := map[string]bool{}
	title := func(v any, p string) string {
		base := label(v, p+".label", 32)
		name := base
		for i := 2; used[name]; i++ {
			require(!strict, p+" repeats label "+base)
			name = sprint("%s (%d)", base, i)
		}
		used[name] = true
		return name
	}
	for i, v := range array(a["inputs"], "inputs", 8) {
		p := sprint("inputs[%d]", i)
		o := shape(v, p, "key", "label", "min", "max", "value")
		k, _ := o["key"].(string)
		add(k)
		m.Names = append(m.Names, k)
		l, h, val := integer(o["min"], p), integer(o["max"], p), integer(o["value"], p)
		require(l < h && l <= val && val <= h, p+" needs min < max and a value in range")
		m.Inputs = append(m.Inputs, Input{Name: title(o["label"], p), L: f(l), H: f(h), V: val, Step: 1})
	}
	s, _ := a["state"].(obj)
	require(len(s) > 0 && len(s) <= 12, "state needs 1–12 values")
	m.State = map[string]float64{}
	m.Keys = slices.Sorted(maps.Keys(s))
	for _, k := range m.Keys {
		add(k)
		n, ok := s[k].(float64)
		require(ok && math.Abs(n) <= 1e9, "state."+k+" needs a number within ±1 billion")
		m.State[k] = n
	}
	nodes := 0
	var check func(any, string, int)
	check = func(v any, p string, dep int) {
		nodes++
		require(nodes <= 600 && dep <= 14, p+" exceeds expression limits")
		switch x := v.(type) {
		case float64:
			require(math.Abs(x) <= 1e9, p+" literal exceeds ±1 billion")
		case string:
			require(names[x], p+" unknown variable "+x)
		case []any:
			require(len(x) >= 2, p+" incomplete operation")
			op, _ := x[0].(string)
			j := slices.Index(operators, op)
			require(j >= 0, p+" unknown operation "+op)
			require(len(x) == choose(j == 13, 4, choose(j >= 10, 2, 3)), p+" wrong operand count for "+op)
			for i, child := range x[1:] {
				check(child, sprint("%s[%d]", p, i+1), dep+1)
			}
		default:
			panic(p + " invalid expression")
		}
	}
	next := shape(a["next"], "next", m.Keys...)
	for _, k := range m.Keys {
		check(next[k], "next."+k, 0)
		m.Next = append(m.Next, next[k])
	}
	clear(used)
	for i, v := range array(a["metrics"], "metrics", 5) {
		p := sprint("metrics[%d]", i)
		o := shape(v, p, "label", "value")
		m.Metrics = append(m.Metrics, title(o["label"], p))
		check(o["value"], p+".value", 0)
		m.Outputs = append(m.Outputs, o["value"])
	}
	return
}
func (m Manifest) run(p []string) (trace []Frame, err error) {
	defer func() {
		if v := recover(); v != nil {
			err = fmt.Errorf("%v", v)
		}
	}()
	if p == nil {
		p = m.defaults()
	}
	if err = validateParams(m.Lab, p); err != nil {
		return
	}
	initRust()
	env := maps.Clone(m.State)
	for i, k := range m.Names {
		env[k] = realNum(p[i])
	}
	var calc func(any) float64
	calc = func(v any) float64 {
		switch x := v.(type) {
		case float64:
			return x
		case string:
			return env[x]
		case []any:
			j := slices.Index(operators, x[0].(string))
			a := calc(x[1])
			if j == 13 {
				return calc(x[choose(a != 0, 2, 3)])
			}
			b := 0.
			if j < 10 {
				b = calc(x[2])
			}
			if (j == 3 || j == 4) && b == 0 {
				panic("Division or modulo by zero at tick " + str(env["tick"]))
			}
			n := rust.Call("op", j, a, b).Float()
			if !(math.Abs(n) <= 1e15) {
				panic("Numeric limit at tick " + str(env["tick"]))
			}
			return n
		}
		panic("Unknown expression")
	}
	buf := make([]float64, len(m.Keys))
	r := Model{}
	for i := 1; i <= m.Steps; i++ {
		env["tick"] = f(i)
		for j, v := range m.Next {
			buf[j] = calc(v)
		}
		for j, k := range m.Keys {
			env[k] = buf[j]
			r.detail(sprint("%s = %.6g", k, buf[j]))
		}
		vals := make([]any, len(m.Outputs))
		for j, v := range m.Outputs {
			vals[j] = calc(v)
		}
		r.e("Tick "+str(i), vals...)
	}
	return r.Trace, nil
}
