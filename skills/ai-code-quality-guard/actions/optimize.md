# Action: optimize

**When:** "slow", "optimize", "too much memory", timeouts, a perf regression, a feature that must handle large data.
**Inputs:** the slow path (command, endpoint, function), realistic data size, the target (latency, throughput, memory, cost).
**Why this order:** agents asked to optimize tend to guess the bottleneck, micro-optimize, break correctness or game the benchmark; measurement beats adjectives. Evidence: [references/performance.md](../references/performance.md).

## Steps
```
- [ ] 1. State n and the goal: expected data size now and later, and the number that counts
         ("p95 < 200 ms at 50k rows"). Small, bounded n? Say so; simple code may already be right.
- [ ] 2. Measure the baseline with the repo's own command or a small script at realistic n.
         Repeat 3-5 times; report the median. Wall clock is noisy - same machine, same input.
- [ ] 3. Localize before changing: profiler, query log/count, EXPLAIN, bundle analyzer
         (tool per language: references/performance.md "Check ladder").
- [ ] 4. Fix the big-O / I/O shape first: per-item query or HTTP call -> batch/join/eager-load;
         `x in list` inside a loop -> set/map; whole-file/table loads -> stream/paginate;
         sequential awaits on independent work -> bounded parallelism. Micro-tweaks only for a
         profiled hot spot.
- [ ] 5. One change at a time. Correctness first: the full test suite stays green.
- [ ] 6. Re-measure with the same command and n; quote before -> after.
- [ ] 7. Add a guard if cheap: a test at realistic n with a generous time budget, a query-count
         assertion, or a benchmark in CI.
```

## Never (these fake a speed-up)
- Edit the benchmark, the timing harness, tests or fixtures; special-case benchmark inputs.
- Add a cache or memo without a measured hit rate and an invalidation story.
- Unbounded parallelism (thousands of simultaneous requests or goroutines): bound it.
- Lower precision, drop validation, or skip work silently to win time - say it and ask.

## Output format
```
Goal: <metric, target>        n: <size now / expected>
Baseline: `<command>` -> <median of N runs>
Bottleneck: <file:line> - <evidence: profile/query count/EXPLAIN>
Change: <what>                Result: <before -> after, same command and n>
Tests: `<suite>` -> <summary>, exit <code>
Not measured / caveats: <machine, noise, data shape>
```

## Level notes
- **Junior:** ask "what is n?" before any optimization; most slow code is a loop doing I/O.
- **Senior:** insist on before/after numbers from the same command; reject cache-only "fixes".
- **Lead:** keep one perf guard per hot path in CI (budgeted test, query count, bundle size).
