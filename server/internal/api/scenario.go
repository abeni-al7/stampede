package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"regexp"
	"strings"
	"unicode/utf8"
)

// The scenario document the page shares, mirrored from core/src/model.ts
// (checkScenario). The server checks shape and limits and stores the
// re-encoded struct, so a stored document holds only these fields whatever the
// request carried. Results are not stored: the page recomputes them from the
// seed.

const maxPolicies = 8

type Service struct {
	Workers     int     `json:"workers"`
	ServiceMs   float64 `json:"serviceMs"`
	Spread      float64 `json:"spread"`
	QueueLimit  int     `json:"queueLimit"`
	Order       string  `json:"order"`
	ShedAfterMs float64 `json:"shedAfterMs"`
}

type Load struct {
	RPS       float64 `json:"rps"`
	TimeoutMs float64 `json:"timeoutMs"`
	DurationS int     `json:"durationS"`
}

type Fault struct {
	StartS      float64 `json:"startS"`
	DurationS   float64 `json:"durationS"`
	Slowdown    float64 `json:"slowdown"`
	LostWorkers float64 `json:"lostWorkers"`
}

type Policy struct {
	ID      string  `json:"id"`
	Name    string  `json:"name"`
	Retries int     `json:"retries"`
	Backoff string  `json:"backoff"`
	BaseMs  float64 `json:"baseMs"`
	Budget  float64 `json:"budget"`
	Breaker bool    `json:"breaker"`
}

type Scenario struct {
	V        int      `json:"v"`
	Name     string   `json:"name"`
	Seed     int64    `json:"seed"`
	Service  Service  `json:"service"`
	Load     Load     `json:"load"`
	Fault    Fault    `json:"fault"`
	Policies []Policy `json:"policies"`
}

var (
	errBadScenario = errors.New("bad scenario")
	policyID       = regexp.MustCompile(`^[a-z0-9-]{1,32}$`)
)

func bad(format string, a ...any) error {
	return fmt.Errorf("%w: %s", errBadScenario, fmt.Sprintf(format, a...))
}

func text(s string, max int) bool {
	return strings.TrimSpace(s) != "" && utf8.ValidString(s) && utf8.RuneCountInString(s) <= max && !strings.ContainsAny(s, "\x00\r\n")
}

func between(x, lo, hi float64) bool {
	return !math.IsNaN(x) && !math.IsInf(x, 0) && x >= lo && x <= hi
}

// decodeScenario parses and checks a request body, returning the canonical
// encoding to store.
func decodeScenario(body []byte) ([]byte, error) {
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	var s Scenario
	if err := dec.Decode(&s); err != nil {
		return nil, bad("not a Stampede scenario")
	}
	if dec.More() {
		return nil, bad("trailing data after the scenario")
	}
	if err := s.check(); err != nil {
		return nil, err
	}
	return json.Marshal(s)
}

func (s *Scenario) check() error {
	if s.V != 1 {
		return bad("unknown version")
	}
	if !text(s.Name, 80) {
		return bad("the name must be 1 to 80 characters on one line")
	}
	if s.Seed < 0 || s.Seed > 1<<31 {
		return bad("the seed must be a whole number")
	}
	v := s.Service
	switch {
	case v.Workers < 1 || v.Workers > 200:
		return bad("workers must be 1 to 200")
	case !between(v.ServiceMs, 1, 5000):
		return bad("service time must be 1 ms to 5 s")
	case !between(v.Spread, 0, 1.5):
		return bad("spread must be 0 to 1.5")
	case v.QueueLimit < 0 || v.QueueLimit > 100_000:
		return bad("the queue limit must be 0 to 100,000")
	case v.Order != "fifo" && v.Order != "lifo":
		return bad("queue order must be fifo or lifo")
	case !between(v.ShedAfterMs, 0, 60_000):
		return bad("shedding must be 0 to 60 s")
	}
	l := s.Load
	switch {
	case !between(l.RPS, 1, 2000):
		return bad("load must be 1 to 2,000 requests a second")
	case !between(l.TimeoutMs, 10, 60_000):
		return bad("the timeout must be 10 ms to 60 s")
	case l.DurationS < 30 || l.DurationS > 900:
		return bad("a run lasts 30 s to 15 minutes")
	}
	f := s.Fault
	d := float64(l.DurationS)
	switch {
	case !between(f.StartS, 0, d) || !between(f.DurationS, 0, d):
		return bad("the fault must fall inside the run")
	case !between(f.Slowdown, 1, 50):
		return bad("the slowdown must be 1x to 50x")
	case !between(f.LostWorkers, 0, 0.9):
		return bad("lost workers must be 0%% to 90%%")
	}
	if len(s.Policies) < 1 || len(s.Policies) > maxPolicies {
		return bad("a scenario compares 1 to %d policies", maxPolicies)
	}
	seen := map[string]bool{}
	maxRetries := 0
	for _, p := range s.Policies {
		if !policyID.MatchString(p.ID) || seen[p.ID] {
			return bad("each policy needs a unique id")
		}
		seen[p.ID] = true
		switch {
		case !text(p.Name, 60):
			return bad("a policy name must be 1 to 60 characters")
		case p.Retries < 0 || p.Retries > 10:
			return bad("retries must be 0 to 10")
		case p.Backoff != "none" && p.Backoff != "exponential" && p.Backoff != "jitter":
			return bad("backoff must be none, exponential or jitter")
		case !between(p.BaseMs, 0, 10_000):
			return bad("the base delay must be 0 to 10 s")
		case !between(p.Budget, 0, 1):
			return bad("the retry budget must be 0 to 1")
		}
		maxRetries = max(maxRetries, p.Retries)
	}
	if l.RPS*d*float64(1+maxRetries) > 3_000_000 {
		return bad("this scenario would simulate too many attempts")
	}
	return nil
}
