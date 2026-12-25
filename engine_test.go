package main

import (
	_ "embed"
	"encoding/json"
	"math"
	"testing"
)

//go:embed testdata/reference.json
var snapshots []byte

func TestParity(t *testing.T) {
	var a []struct {
		ID, N int
		P     []string
		M     []float64
	}
	if err := json.Unmarshal(snapshots, &a); err != nil || len(a) != 960 {
		t.Fatal(err, len(a))
	}
	var mm [][][]float64
	if err := json.Unmarshal(metrics, &mm); err != nil || len(mm) != len(a) {
		t.Fatal("Trace fixtures", err)
	}
	for k, v := range a {
		tr, err := simulate(v.ID, v.P, nil)
		if err != nil || len(tr) != v.N {
			t.Errorf("%d %v len %d vs %d %v", v.ID, v.P, len(tr), v.N, err)
			continue
		}
		for j, fr := range tr {
			m := fr.M
			for i, x := range mm[k][j] {
				if math.Abs(x-m[i]) > 1e-8 {
					t.Errorf("%d %v got %v expected %v", v.ID, v.P, m, mm[k][j])
					break
				}
			}
		}
	}
}

//go:embed testdata/metrics.json
var metrics []byte
