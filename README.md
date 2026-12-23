[![CI](https://github.com/fneuhoff-ph/Jed/actions/workflows/ci.yml/badge.svg)](https://github.com/fneuhoff-ph/Jed/actions/workflows/ci.yml)

# Jed

*Gettext Style i18n for Modern JavaScript Apps*

For more info, please visit the docs site at <http://messageformat.github.io/Jed>.

## You sure you don't want something more modern?

Jed is feature complete in my opinion. I am happy to fix bugs, but generally am not interested in adding more to the library.

I also maintain [messageformat.js](https://github.com/messageformat/messageformat.js). If you don't specifically need a gettext implementation, I might suggest using MessageFormat instead, as it has better support for plurals/gender and has built-in locale data.


## Parsing Gettext Files

Jed doesn't include a Gettext file parser, but several third-party parsers exist that can have their output adapted for Jed.

#### Node

Just search the npm repository, there are several PO and MO file parsers available.

#### Browser

[Jed Gettext Parser](https://github.com/WrinklyNinja/jed-gettext-parser) is the only known browser MO file parser, and it also works in Node, and outputs Jed-compatible data directly.

[gettext.js](https://code.google.com/p/gettext-js) and [Pomo.js](https://github.com/cfv1984/pomo) both include browser-compatible PO file parsers.

## Todo

* Build time generation of plural form functions
* Web interface for building translation sets
* Code introspection for default values

## License

Jed is a member project of the [JavaScript Foundation](https://js.foundation/)

You may use this software under the MIT License.

## Contributor License Agreement

We require all contributions to be covered under the JS Foundation's [Contributor License Agreement](https://js.foundation/CLA/). This can be done electronically and essentially ensures that you are making it clear that your contributions are your contributions, you have the legal right to contribute and you are transferring the copyright of your works to the JS Foundation.

If you are an unfamiliar contributor to the committer assessing your pull request, it is best to make it clear how you are covered by a CLA in the notes of the pull request. The committer will verify your status.

If your GitHub user id you are submitting your pull request from differs from the e-mail address which you have signed your CLA under, you should specifically note what you have your CLA filed under (and for CCLA that you are listed under your company's authorised contributors).


## Author

* Alex Sexton - @slexaxton - <https://alexsexton.com/>


## Credits

A good chunk of sanity checking was done against the gettext.js tests. That was written by:

* Joshua I. Miller

The sprintf implementation is from:

* Alexandru Marasteanu <alexaholic [at) gmail (dot] com>


## The name

The name jed.js is an homage to Jed Schmidt (<https://github.com/jed>) the JavaScript community member who is a japanese translator by day, and a "hobbyist" JavaScript programmer by night. Give your kids three character names and they'll probably get software named after them too.

## TypeScript / ESM (v2)

Jed is now written in TypeScript and ships ESM + CJS builds with types:

```ts
import { Jed } from 'jed';
const i18n = new Jed({ locale_data });
i18n.ngettext('apple', 'apples', 3);
```

The AMD wrapper and the global `Jed` leak are gone. Develop with `npm test`,
`npm run build`, `npm run bench`. See `docs/PERFORMANCE.md`.

## Performance

The TypeScript rewrite is faster than the original `jed.js` across the board,
most of all for plural lookups (`ngettext` and friends), which no longer
re-parse the plural-forms header on every call. Both versions are measured side
by side by `npm run bench`; details in [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

<!-- bench:start -->
Operations per second, higher is better (Node v24.11.1, 2026-12-23; run-to-run noise is about ±10%).

| Scenario | Old (JS, v1.1.1) | New (TypeScript) | Speedup |
| --- | ---: | ---: | ---: |
| gettext hit | 12.2M | 14.6M | **1.2x** |
| gettext miss | 273k | 9.9M | **36x** |
| dgettext (other domain) | 9.9M | 13.0M | **1.3x** |
| pgettext (context) | 7.2M | 9.1M | **1.3x** |
| gettext hit (10k-key catalog, rotating keys) | 9.1M | 10.8M | **1.2x** |
| pgettext (10k-key catalog) | 7.2M | 9.0M | **1.3x** |
| gettext hit + sprintf %s (chain fetch) | 1.8M | 7.9M | **4.4x** |
| ngettext hit (ru, rotating n) | 39k | 9.2M | **238x** |
| ngettext miss (ru, rotating n) | 35k | 8.9M | **252x** |
| dcnpgettext (domain+ctx+plural) | 35k | 6.6M | **190x** |
| chain translate().ifPlural().fetch(args) | 39k | 8.5M | **218x** |
| plural compile (7 locales) | 10k | 38k | **3.7x** |
| plural evaluate (ar, n=0..199) | 9k | 69k | **7.4x** |
| sprintf static string (no placeholders) | 4.8M | 13.4M | **2.8x** |
| sprintf positional (cached format) | 1.8M | 9.0M | **4.9x** |
| sprintf named (cached format) | 1.7M | 6.2M | **3.6x** |
| sprintf padding (cached format) | 729k | 2.5M | **3.4x** |
| sprintf many distinct formats | 2.0M | 6.7M | **3.4x** |
| construct with 10k-key catalog | 5.7M | 11.1M | **2.0x** |
<!-- bench:end -->

Refresh this table with `npm run bench && npm run bench:readme`.
