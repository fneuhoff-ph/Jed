# Performance

Run `npm run bench` (add `--quick` for a fast pass, `--baseline` to overwrite
`bench/results/baseline.json`). Each scenario runs against the untouched
original (`legacy/jed.cjs`) and the TypeScript implementation (`src`).
The old-vs-new results table lives in the [README](../README.md#performance)
and is regenerated with `npm run bench && npm run bench:readme`.

## What changed

1. Plural-forms parsing: the Jison table parser was replaced by a small
   hand-written recursive-descent parser (about 3.7x faster compile, same AST).
2. Plural evaluation: the AST is compiled once into a closure tree instead of
   re-walking it and allocating closures per node on each call.
3. `dcnpgettext` re-parsed the plural header on every call (twice on a miss);
   compiled plural functions are now cached per header string.
4. sprintf: `Map` parse cache, `padStart`-free `repeat`, string concatenation
   instead of array join, cheap `typeof` checks before `Object#toString`.
5. `dcnpgettext`: plain gettext (no count) takes a fast path that skips the
   plural-forms lookup entirely; the miss path moved into a separate method.
