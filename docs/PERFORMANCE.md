# Performance

Run `npm run bench` (add `--quick` for a fast pass, `--baseline` to overwrite
`bench/results/baseline.json`). Each scenario runs against the untouched
original (`legacy/jed.cjs`) and the TypeScript implementation (`src`).
Numbers below: Node 24, Windows 11, ops/s; noise is roughly +/-10%.

| Scenario | legacy | current | speedup |
| --- | ---: | ---: | ---: |
| gettext hit | 10.9M | 10.8M | 1.0x |
| gettext miss | 279k | 10.8M | 39x |
| ngettext hit (ru) | 39k | 7.1M | 190x |
| ngettext miss (ru) | 28k | 6.0M | 210x |
| dcnpgettext (domain+ctx+plural) | 34k | 4.2M | 125x |
| chain translate().ifPlural().fetch() | 38k | 4.5M | 118x |
| plural compile (7 locales) | 9.5k | 34.6k | 3.7x |
| plural evaluate (ar, 200 values) | 8.9k | 69.5k | 7.9x |
| sprintf positional | 1.84M | 3.49M | 1.9x |
| sprintf named | 1.71M | 2.84M | 1.7x |
| sprintf padding | 0.69M | 1.30M | 1.9x |
| construct, 10k keys | 5.4M | 10.0M | 1.9x |

## What changed

1. Plural-forms parsing: the Jison table parser was replaced by a small
   hand-written recursive-descent parser (about 3.7x faster compile, same AST).
2. Plural evaluation: the AST is compiled once into a closure tree instead of
   re-walking it and allocating closures per node on each call.
3. `dcnpgettext` re-parsed the plural header on every call (twice on a miss);
   compiled plural functions are now cached per header string.
4. sprintf: `Map` parse cache, `padStart`-free `repeat`, string concatenation
   instead of array join, cheap `typeof` checks before `Object#toString`.

Plain lookups (`gettext` hit) were already near the property-access floor and
are unchanged.
