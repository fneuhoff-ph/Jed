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
6. sprintf compiled to closures (idea borrowed from
   [frenchkiss.js](https://github.com/koala-interactive/frenchkiss.js), which
   JIT-compiles each message with `new Function`; Jed deliberately does **not**
   use eval/`new Function`, so it stays CSP-safe). Each format string is parsed
   once; everything that does not depend on the arguments (type checks, width,
   precision, pad character, implicit argument index) is resolved at compile
   time, `%s` / `%d` get dedicated closures, and messages without
   placeholders become constants. sprintf is 2-2.6x faster than the previous
   TypeScript version, 3.5-5x faster than the original.
7. Singular lookups (`gettext`, `dgettext`, `pgettext`, ...) use a lean
   lookup that handles the translated-hit case directly and delegates every
   other case (misses, empty entries, errors, callbacks) to `dcnpgettext`.
   About 5-12% faster on hits.

## Tried and rejected

- Copying fewer argument arrays between `Chain#fetch` / `Jed.sprintf` and the
  formatter: 1-5%, below the 5% bar.
- Caching the `context + delimiter + key` string for `pgettext`, or a
  resolved per-instance lookup cache: breaks edits to `locale_data` after
  construction (the original code supports them) for an unmeasurable gain.
