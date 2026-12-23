import { createRequire } from 'node:module';
import { Jed } from '../src';

const require = createRequire(import.meta.url);
const Legacy = require('../legacy/jed.cjs');

export const PLURAL_FORMS: Record<string, string> = {
  en: 'nplurals=2; plural=(n != 1);',
  ru: 'nplurals=3; plural=(n%10==1 && n%100!=11 ? 0 : n%10>=2 && n%10<=4 && (n%100<10 || n%100>=20) ? 1 : 2)',
  ar: 'nplurals=6; plural= n==0 ? 0 : n==1 ? 1 : n==2 ? 2 : n%100>=3 && n%100<=10 ? 3 : n%100>=11 ? 4 : 5;',
  pl: 'nplurals=3; plural=n==1 ? 0 : n%10>=2 && n%10<=4 && (n%100<10 || n%100>=20) ? 1 : 2',
  cs: 'nplurals=3; plural=(n==1) ? 0 : (n>=2 && n<=4) ? 1 : 2',
  ja: 'nplurals=1; plural=0;',
  sl: 'nplurals=4; plural=(n%100==1 ? 1 : n%100==2 ? 2 : n%100==3 || n%100==4 ? 3 : 0)'
};

function buildLocaleData(keyCount: number) {
  const messages: Record<string, unknown> = {
    '': { domain: 'messages', lang: 'ru', plural_forms: PLURAL_FORMS['ru'] },
    apple: ['яблоко', 'яблока', 'яблок'],
    greeting: ['Привет, %s!'],
    'menu\u0004open': ['Открыть']
  };
  for (let i = 0; i < keyCount; i++) {
    messages[`key ${i}`] = [`translation ${i}`];
  }
  return {
    messages,
    other: {
      '': { domain: 'other', lang: 'ru', plural_forms: PLURAL_FORMS['ru'] },
      hello: ['Привет']
    }
  };
}

export interface Impl {
  name: string;
  create: (data: any) => any;
  lib: any;
}

export const implementations: Impl[] = [
  {
    name: 'legacy',
    create: (data) => new Legacy({ locale_data: data }),
    lib: Legacy
  },
  {
    name: 'current',
    create: (data) => new Jed({ locale_data: data }),
    lib: Jed
  }
];

export interface Scenario {
  name: string;
  // Receives a freshly prepared implementation; returns the function to time.
  prepare: (impl: Impl) => () => unknown;
}

let sink: unknown;
export const consume = (value: unknown): void => {
  sink = value;
};
export const lastSink = (): unknown => sink;

const data = buildLocaleData(100);
const bigData = buildLocaleData(10_000);
const pluralNumbers = [0, 1, 2, 5, 11, 21, 101, 1000];

export const scenarios: Scenario[] = [
  {
    name: 'gettext hit',
    prepare: (impl) => {
      const i18n = impl.create(data);
      return () => i18n.gettext('key 50');
    }
  },
  {
    name: 'gettext miss',
    prepare: (impl) => {
      const i18n = impl.create(data);
      return () => i18n.gettext('not translated');
    }
  },
  {
    name: 'dgettext (other domain)',
    prepare: (impl) => {
      const i18n = impl.create(data);
      return () => i18n.dgettext('other', 'hello');
    }
  },
  {
    name: 'pgettext (context)',
    prepare: (impl) => {
      const i18n = impl.create(data);
      return () => i18n.pgettext('menu', 'open');
    }
  },
  {
    name: 'gettext hit (10k-key catalog, rotating keys)',
    prepare: (impl) => {
      const i18n = impl.create(bigData);
      const keys = Array.from({ length: 1000 }, (_, i) => `key ${i * 7}`);
      let index = 0;
      return () => i18n.gettext(keys[index++ % keys.length]);
    }
  },
  {
    name: 'pgettext (10k-key catalog)',
    prepare: (impl) => {
      const i18n = impl.create(bigData);
      return () => i18n.pgettext('menu', 'open');
    }
  },
  {
    name: 'gettext hit + sprintf %s (chain fetch)',
    prepare: (impl) => {
      const i18n = impl.create(data);
      return () => i18n.translate('greeting').fetch('Anna');
    }
  },
  {
    name: 'ngettext hit (ru, rotating n)',
    prepare: (impl) => {
      const i18n = impl.create(data);
      let index = 0;
      return () =>
        i18n.ngettext(
          'apple',
          'apples',
          pluralNumbers[index++ % pluralNumbers.length]
        );
    }
  },
  {
    name: 'ngettext miss (ru, rotating n)',
    prepare: (impl) => {
      const i18n = impl.create(data);
      let index = 0;
      return () =>
        i18n.ngettext(
          'pear',
          'pears',
          pluralNumbers[index++ % pluralNumbers.length]
        );
    }
  },
  {
    name: 'dcnpgettext (domain+ctx+plural)',
    prepare: (impl) => {
      const i18n = impl.create(data);
      return () => i18n.dcnpgettext('messages', 'menu', 'open', 'opens', 3);
    }
  },
  {
    name: 'chain translate().ifPlural().fetch(args)',
    prepare: (impl) => {
      const i18n = impl.create(data);
      return () => i18n.translate('apple').ifPlural(5, 'apples').fetch(5, 'x');
    }
  },
  {
    name: 'plural compile (7 locales)',
    prepare: (impl) => {
      const forms = Object.values(PLURAL_FORMS);
      return () => forms.map((form) => impl.lib.PF.compile(form));
    }
  },
  {
    name: 'plural evaluate (ar, n=0..199)',
    prepare: (impl) => {
      const compiled = impl.lib.PF.compile(PLURAL_FORMS['ar']);
      return () => {
        let total = 0;
        for (let n = 0; n < 200; n++) total += compiled(n);
        return total;
      };
    }
  },
  {
    name: 'sprintf static string (no placeholders)',
    prepare: (impl) => () =>
      impl.lib.sprintf('A plain message with no placeholders')
  },
  {
    name: 'sprintf positional (cached format)',
    prepare: (impl) => () => impl.lib.sprintf('%s has %d items', 'cart', 3)
  },
  {
    name: 'sprintf named (cached format)',
    prepare: (impl) => {
      const args = { user: { name: 'ann' }, count: 3 };
      return () => impl.lib.sprintf('%(user.name)s has %(count)d items', args);
    }
  },
  {
    name: 'sprintf padding (cached format)',
    prepare: (impl) => () =>
      impl.lib.sprintf("%'*10s|%-6d|%05.1f", 'a', 2, 3.14159)
  },
  {
    name: 'sprintf many distinct formats',
    prepare: (impl) => {
      let counter = 0;
      return () => impl.lib.sprintf(`item ${counter++ % 500}: %s`, 'x');
    }
  },
  {
    name: 'construct with 10k-key catalog',
    prepare: (impl) => () => impl.create(bigData)
  }
];
