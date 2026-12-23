import { Chain } from './chain';
import { PF } from './plural';
import { sprintf } from './sprintf';
import type { Domain, DomainMeta, JedOptions, LocaleData } from './types';

const DEFAULT_PLURAL_FORMS = 'nplurals=2; plural=(n != 1);';

const defaultOptions = (): Required<
  Pick<JedOptions, 'locale_data' | 'domain' | 'debug'>
> => ({
  locale_data: {
    messages: {
      '': {
        domain: 'messages',
        lang: 'en',
        plural_forms: DEFAULT_PLURAL_FORMS
      }
    }
  },
  domain: 'messages',
  debug: false
});

const pluralFuncCache = new Map<string, (n: number) => number>();

function getPluralFormFunc(pluralForms?: string): (n: number) => number {
  const source = pluralForms || DEFAULT_PLURAL_FORMS;
  let compiled = pluralFuncCache.get(source);
  if (compiled === undefined) {
    compiled = PF.compile(source);
    pluralFuncCache.set(source, compiled);
  }
  return compiled;
}

function readPluralForms(meta: DomainMeta | undefined): string | undefined {
  return meta?.plural_forms || meta?.['Plural-Forms'] || meta?.['plural-forms'];
}

/** Gettext-compatible i18n. */
export class Jed {
  /** The gettext spec's context delimiter (`context\u0004key`). Change if your tooling differs. */
  static context_delimiter = String.fromCharCode(4);

  static PF = PF;

  static sprintf(fmt: string, ...args: unknown[]): string {
    const values = Array.isArray(args[0]) ? (args[0] as unknown[]) : args;
    return sprintf(fmt, ...values);
  }

  /** Evaluate a plural expression for `n`. */
  static parse_plural(pluralForms: string, n: number): number {
    return PF.compile(pluralForms)(n);
  }

  defaults: ReturnType<typeof defaultOptions>;
  options: JedOptions;
  private currentDomain!: string;

  constructor(options: JedOptions = {}) {
    this.defaults = defaultOptions();
    this.options = { ...this.defaults, ...options };
    this.textdomain(this.options.domain);

    if (options.domain && !this.options.locale_data?.[options.domain]) {
      throw new Error(
        'Text domain set to non-existent domain: `' + options.domain + '`'
      );
    }
  }

  translate(key: string): Chain {
    return new Chain(key, this);
  }

  textdomain(): string;
  textdomain(domain: string | undefined): string | undefined;
  textdomain(domain?: string): string | undefined {
    if (!domain) {
      return this.currentDomain;
    }
    this.currentDomain = domain;
    return undefined;
  }

  gettext(key: string): string {
    return this.dcnpgettext(undefined, undefined, key);
  }

  dgettext(domain: string, key: string): string {
    return this.dcnpgettext(domain, undefined, key);
  }

  dcgettext(domain: string, key: string): string {
    return this.dcnpgettext(domain, undefined, key);
  }

  ngettext(singularKey: string, pluralKey: string, val: number): string {
    return this.dcnpgettext(undefined, undefined, singularKey, pluralKey, val);
  }

  dngettext(
    domain: string,
    singularKey: string,
    pluralKey: string,
    val: number
  ): string {
    return this.dcnpgettext(domain, undefined, singularKey, pluralKey, val);
  }

  dcngettext(
    domain: string,
    singularKey: string,
    pluralKey: string,
    val: number
  ): string {
    return this.dcnpgettext(domain, undefined, singularKey, pluralKey, val);
  }

  pgettext(context: string, key: string): string {
    return this.dcnpgettext(undefined, context, key);
  }

  dpgettext(domain: string, context: string, key: string): string {
    return this.dcnpgettext(domain, context, key);
  }

  dcpgettext(domain: string, context: string, key: string): string {
    return this.dcnpgettext(domain, context, key);
  }

  npgettext(
    context: string,
    singularKey: string,
    pluralKey: string,
    val: number
  ): string {
    return this.dcnpgettext(undefined, context, singularKey, pluralKey, val);
  }

  dnpgettext(
    domain: string,
    context: string,
    singularKey: string,
    pluralKey: string,
    val: number
  ): string {
    return this.dcnpgettext(domain, context, singularKey, pluralKey, val);
  }

  /** The fully qualified gettext function; every other variant delegates here. */
  dcnpgettext(
    domain: string | undefined,
    context: string | undefined,
    singularKey: string,
    pluralKey?: string,
    val?: number | string
  ): string {
    pluralKey = pluralKey || singularKey;
    domain = domain || this.currentDomain;

    // Broken instance: fall back to untranslated english.
    if (!this.options) {
      const fallback = new Jed();
      return fallback.dcnpgettext(
        undefined,
        undefined,
        singularKey,
        pluralKey,
        val
      );
    }

    const localeData: LocaleData | undefined = this.options.locale_data;
    if (!localeData) {
      throw new Error('No locale data provided.');
    }
    if (!localeData[domain]) {
      throw new Error('Domain `' + domain + '` was not found.');
    }
    if (!localeData[domain]?.['']) {
      throw new Error('No locale meta information provided.');
    }
    // An empty key would address the locale meta entry.
    if (!singularKey) {
      throw new Error('No translation key found.');
    }

    const key = context
      ? context + Jed.context_delimiter + singularKey
      : singularKey;
    const dict = localeData[domain] as Domain;
    const defaultMeta = (localeData['messages'] ||
      this.defaults.locale_data['messages'])?.[''];
    const pluralForms =
      readPluralForms(dict['']) || readPluralForms(defaultMeta);

    let valueIndex: number;
    let count: number | undefined;
    if (val === undefined) {
      valueIndex = 0;
    } else {
      // Invalid numbers throw, but numeric strings are accepted.
      count = typeof val === 'number' ? val : parseInt(val, 10);
      if (Number.isNaN(count)) {
        throw new Error('The number that was passed in is not a number.');
      }
      valueIndex = getPluralFormFunc(pluralForms)(count);
    }

    const translations = dict[key] as string[] | undefined;

    // Missing: revert to english style singular/plural with the keys passed in.
    if (!translations || valueIndex > translations.length) {
      this.options.missing_key_callback?.(key, domain);
      const untranslated = [singularKey, pluralKey];
      if (this.options.debug === true) {
        console.log(
          untranslated[getPluralFormFunc(pluralForms)(count as number)]
        );
      }
      return untranslated[getPluralFormFunc()(count as number)] as string;
    }

    const translated = translations[valueIndex];
    // Empty strings count as untranslated on purpose.
    if (!translated) {
      return [singularKey, pluralKey][
        getPluralFormFunc()(count as number)
      ] as string;
    }
    return translated;
  }

  sprintf(fmt: string, ...args: unknown[]): string {
    return Jed.sprintf(fmt, ...args);
  }
}
