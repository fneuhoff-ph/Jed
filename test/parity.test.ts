import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { Jed } from '../src';
import type { LocaleData } from '../src';

/** The subset of the API shared by the legacy and the TypeScript implementation. */
interface Translator {
  gettext(key: string): string;
  dgettext(domain: string, key: string): string;
  dcgettext(domain: string, key: string): string;
  pgettext(context: string, key: string): string;
  dpgettext(domain: string, context: string, key: string): string;
  dcpgettext(domain: string, context: string, key: string): string;
}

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

  it('formats an extended sprintf table identically, including errors', () => {
    const outcome = (fn: () => string): string => {
      try {
        return 'ok:' + fn();
      } catch (error) {
        // V8's wording for a method call on undefined differs between the
        // implementations; only the error class is comparable there.
        if (error instanceof TypeError) {
          return 'error:TypeError';
        }
        return (
          'error:' +
          (typeof error === 'string' ? error : (error as Error).message)
        );
      }
    };
    const cases: [string, unknown[]][] = [
      ['', []],
      ['no placeholders', []],
      ['100%%', []],
      ['%s%s', ['a', 'b']],
      ['%s %1$s %s', ['a', 'b']],
      ['%2$s-%1$s-%2$s', ['x', 'y']],
      ['%05d|%+d|%+.1f|%.0f|%5.1f', [42, 7, 2.55, 2.5, 3.14159]],
      ['%x %X %o %b %c', [255, 255, 8, 5, 97]],
      ["%-6s|%6s|%'#6d|%.2s|%5.2s", ['ab', 'cd', 12, 'xyz', 'xyz']],
      ['%e|%.2e|%+e', [1234.5, 1234.5, 1234.5]],
      ['%u', [-5]],
      ['%d', [new Number(5)]],
      ['%s', [{ toString: () => 'obj' }]],
      ['%s|%s|%d', [undefined, null, 1.9]],
      ['%(a)s %(b.c)s %(d[1])d', [{ a: 'A', b: { c: 'C' }, d: [0, 9] }]],
      ['%d', ['x']],
      ['%d', [null]],
      ['%(a)s', [{}]],
      ['%(a)s', []],
      ['%(a)s %s', [{ a: 1 }]],
      ['%s %(a)s', [{ a: 1 }]],
      ['%q', [1]],
      ['%(1a)s', [{}]],
      ['%s %s', ['only one']]
    ];
    for (const [format, args] of cases) {
      expect(
        outcome(() => Jed.sprintf(format, args)),
        format
      ).toBe(outcome(() => Legacy.sprintf(format, args)));
      expect(
        outcome(() => Jed.sprintf(format, ...args)),
        format
      ).toBe(outcome(() => Legacy.sprintf(format, ...args)));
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
    const next = new Jed({ locale_data: localeData as unknown as LocaleData });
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

  it('gettext variants behave identically for hits, misses, empties and invalid setups', () => {
    const outcome = (fn: () => string): string => {
      try {
        return 'ok:' + fn();
      } catch (error) {
        return 'error:' + (error as Error).message;
      }
    };
    const localeData = {
      messages: {
        '': { domain: 'messages', lang: 'en' },
        hello: ['Hallo'],
        empty: [''],
        'ctx\u0004hello': ['Kontext Hallo']
      },
      other: { '': { domain: 'other', lang: 'en' }, hello: ['Hallo (other)'] },
      nometa: { hello: ['x'] }
    };
    const calls: [string, (i18n: Translator) => string][] = [
      ['gettext hit', (i18n) => i18n.gettext('hello')],
      ['gettext miss', (i18n) => i18n.gettext('absent')],
      ['gettext empty translation', (i18n) => i18n.gettext('empty')],
      ['gettext empty key', (i18n) => i18n.gettext('')],
      ['dgettext hit', (i18n) => i18n.dgettext('other', 'hello')],
      ['dgettext unknown domain', (i18n) => i18n.dgettext('nope', 'hello')],
      ['dgettext without meta', (i18n) => i18n.dgettext('nometa', 'hello')],
      ['dcgettext hit', (i18n) => i18n.dcgettext('other', 'hello')],
      ['pgettext hit', (i18n) => i18n.pgettext('ctx', 'hello')],
      ['pgettext miss', (i18n) => i18n.pgettext('nope', 'hello')],
      ['dpgettext miss', (i18n) => i18n.dpgettext('other', 'ctx', 'hello')],
      ['dcpgettext hit', (i18n) => i18n.dcpgettext('messages', 'ctx', 'hello')]
    ];
    for (const [label, call] of calls) {
      const next = new Jed({
        locale_data: localeData as unknown as LocaleData
      });
      const legacy = new Legacy({ locale_data: localeData });
      expect(
        outcome(() => call(next)),
        label
      ).toBe(outcome(() => call(legacy)));
    }

    // Missing-key callback fires for misses only, with identical arguments.
    const seenNext: unknown[] = [];
    const seenLegacy: unknown[] = [];
    const next = new Jed({
      locale_data: localeData as unknown as LocaleData,
      missing_key_callback: (...args) => seenNext.push(args)
    });
    const legacy = new Legacy({
      locale_data: localeData,
      missing_key_callback: (...args: unknown[]) => seenLegacy.push(args)
    });
    for (const call of [
      (i18n: Translator) => i18n.gettext('hello'),
      (i18n: Translator) => i18n.gettext('absent'),
      (i18n: Translator) => i18n.pgettext('ctx', 'absent')
    ]) {
      call(next);
      call(legacy);
    }
    expect(seenNext).toEqual(seenLegacy);
    expect(seenNext).toHaveLength(2);
  });
});
