import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Jed } from '../src';

const require = createRequire(import.meta.url);
const Legacy = require('../legacy/jed.cjs');

const PLURAL_FORMS = [
  'nplurals=1; plural=0;',
  'nplurals=2; plural=(n != 1);',
  'nplurals=2; plural=n>1;',
  'nplurals=3; plural=(n%10==1 && n%100!=11 ? 0 : n%10>=2 && n%10<=4 && (n%100<10 || n%100>=20) ? 1 : 2)',
  'nplurals=3; plural=(n==1) ? 0 : (n>=2 && n<=4) ? 1 : 2',
  'nplurals=3; plural=n==1 ? 0 : n%10>=2 && n%10<=4 && (n%100<10 || n%100>=20) ? 1 : 2',
  'nplurals=6; plural= n==0 ? 0 : n==1 ? 1 : n==2 ? 2 : n%100>=3 && n%100<=10 ? 3 : n%100>=11 ? 4 : 5;',
  'nplurals=4; plural=(n%100==1 ? 1 : n%100==2 ? 2 : n%100==3 || n%100==4 ? 3 : 0)',
  'nplurals=3; plural=(n==1 ? 0 : (n==0 || (n%100 > 0 && n%100 < 20)) ? 1 : 2);'
];

describe('parity with legacy implementation', () => {
  it('compiles plural forms identically for n = 0..1000', () => {
    for (const forms of PLURAL_FORMS) {
      const next = Jed.PF.compile(forms);
      const legacy = Legacy.PF.compile(forms);
      for (let n = 0; n <= 1000; n++) {
        expect(next(n), `${forms} n=${n}`).toBe(legacy(n));
      }
    }
  });

  it('produces the same plural AST', () => {
    for (const forms of PLURAL_FORMS) {
      expect(Jed.PF.parse(forms)).toEqual(Legacy.PF.parse(forms));
    }
  });

  it('formats sprintf identically', () => {
    const cases: [string, unknown[]][] = [
      ['%s', ['a']],
      ['%d items', [3]],
      ['%5d|%-5d|%05d', [1, 2, 3]],
      ['%+d %+d', [1, -1]],
      ['%.2f', [3.14159]],
      ['%e', [12345.678]],
      ['%b %o %x %X %c %u', [5, 8, 255, 255, 65, -3]],
      ["%'*8s|%-8s|%.3s", ['ab', 'cd', 'abcdef']],
      ['%2$s %1$s', ['a', 'b']],
      ['%(user.name)s is %(user.age)d', [{ user: { name: 'x', age: 4 } }]],
      ['100%% %s', [undefined]],
      ['%s', [null]]
    ];
    for (const [format, args] of cases) {
      expect(Jed.sprintf(format, args), format).toBe(
        Legacy.sprintf(format, args)
      );
      expect(Jed.sprintf(format, ...args), format).toBe(
        Legacy.sprintf(format, ...args)
      );
    }
  });

  it('translates identically including misses and plural lookups', () => {
    const localeData = {
      messages: {
        '': { domain: 'messages', lang: 'ru', plural_forms: PLURAL_FORMS[3] },
        apple: ['яблоко', 'яблока', 'яблок'],
        'menu\u0004open': ['Открыть'],
        empty: ['']
      }
    };
    const next = new Jed({ locale_data: localeData });
    const legacy = new Legacy({ locale_data: localeData });
    for (let n = 0; n <= 200; n++) {
      expect(next.ngettext('apple', 'apples', n)).toBe(
        legacy.ngettext('apple', 'apples', n)
      );
      expect(next.ngettext('pear', 'pears', n)).toBe(
        legacy.ngettext('pear', 'pears', n)
      );
    }
    for (const [context, key] of [
      ['menu', 'open'],
      ['menu', 'close'],
      [undefined, 'empty']
    ] as [string | undefined, string][]) {
      expect(next.dcnpgettext(undefined, context, key)).toBe(
        legacy.dcnpgettext(undefined, context, key)
      );
    }
  });
});
