package main

import (
	"encoding/json"
	"math"
	"slices"
	"strings"
	"testing"
)

func TestManifest(t *testing.T) {
	m, err := manifest(sample, true)
	if err != nil {
		t.Fatal(err)
	}
	a, err := m.run(nil)
	if err != nil || len(a) != 32 || !slices.Equal(a[31].M, []float64{20, 12}) {
		t.Fatalf("sample failed: %v", err)
	}
	for _, s := range []string{"{", strings.Repeat(" ", 65537), strings.Replace(sample, "/1", "/2", 1), strings.Replace(sample, "32", "501", 1), strings.Replace(sample, "Service", "Arrivals", 1), strings.Replace(sample, "Dropped", "Buffered", 1), strings.Replace(sample, "min\"", "bogus\"", 1), strings.Replace(sample, "\"queue\": 0", "\"queue\": 0,\"queue\": 1", 1), strings.Replace(sample, "\"max\",", "\"eval\",", 1)} {
		if _, err := manifest(s, true); err == nil {
			t.Errorf("accepted invalid data: %.100s", s)
		}
	}
	bad := strings.Replace(sample, "\"value\": \"drops\"", "\"value\": [\"/\",1,0]", 1)
	r, _ := compute(Request{Raw: bad, Check: true})
	if !strings.Contains(r.Error, "zero at tick 1") {
		t.Fatal(r.Error)
	}
	if _, err := manifest(strings.Replace(sample, "Service", "Arrivals", 1), false); err != nil {
		t.Fatal(err)
	}
}
func TestGithubRoot(t *testing.T) {
	if repoName("https://github.com/test-user/repo.git/") != "test-user/repo" {
		t.Fatal("git suffix")
	}
	for _, name := range []string{"http://github.com/a/b", "https://github.com/a/b/tree/main", "https://github.com/a/b?x", "https://github.com/a/..", "https://example.com/a/b"} {
		func() {
			defer func() {
				if recover() == nil {
					t.Error(name)
				}
			}()
			repoName(name)
		}()
	}
}
func TestWorker(t *testing.T) {
	cache = nil
	cacheBytes = 0
	for _, l := range catalog {
		q := Request{ID: l.ID, P: l.defaults(), GPU: true}
		r, data := compute(q)
		if r.Error != "" || r.Hit {
			t.Fatalf("%d %s", l.ID, r.Error)
		}
		var v Payload
		if err := json.Unmarshal([]byte(data), &v); err != nil {
			t.Fatal(err)
		}
		for j, s := range v.Stats {
			total := 0.
			lo, hi := math.Inf(1), math.Inf(-1)
			for _, fr := range v.Frames {
				n := fr.M[j]
				lo = min(lo, n)
				hi = max(hi, n)
				total += n
			}
			if s[0] != lo || s[2] != hi || math.Abs(s[1]-total/f(len(v.Frames))) > 1e-7 {
				t.Fatal("summary", l.ID, s)
			}
		}
		hit, copy := compute(q)
		if !hit.Hit || data != copy || hit.Compute != 0 {
			t.Error(l.ID, "cache")
		}
		q.Fresh = true
		fresh, again := compute(q)
		if fresh.Hit || again != data {
			t.Error(l.ID, "fresh run")
		}
		if len(cache) > 24 || cacheBytes > 8<<20 {
			t.Fatal("cache bound")
		}
	}
}
func TestLaneMapping(t *testing.T) {
	for _, id := range []int{44, 45} {
		p := catalog[id-1].defaults()
		x, y := atoi(p[0]), atoi(p[1])
		gpu := series(32, func(i int) int {
			if id == 44 {
				return (i*x + y) / 8
			}
			return i * (x + y) % 32
		})
		a, err := simulate(id, p, gpu)
		b, _ := simulate(id, p, nil)
		if err != nil || encode(a) != encode(b) {
			t.Fatal("mapping", id)
		}
	}
}
