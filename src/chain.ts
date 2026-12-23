import type { Jed } from './jed';
import { sprintf } from './sprintf';

/** Chainable API returned by `Jed#translate`. */
export class Chain {
  private domain?: string;
  private context?: string;
  private pluralKey?: string;
  private value?: number;

  constructor(
    private readonly key: string,
    private readonly i18n: Jed
  ) {}

  onDomain(domain: string): this {
    this.domain = domain;
    return this;
  }

  withContext(context: string): this {
    this.context = context;
    return this;
  }

  ifPlural(num: number, pluralKey: string): this {
    this.value = num;
    this.pluralKey = pluralKey;
    return this;
  }

  /** Translate, then interpolate the arguments (array or varargs) with sprintf. */
  fetch(...args: unknown[]): string {
    const values = Array.isArray(args[0]) ? (args[0] as unknown[]) : args;
    const translated = this.i18n.dcnpgettext(
      this.domain,
      this.context,
      this.key,
      this.pluralKey,
      this.value
    );
    return values.length ? sprintf(translated, ...values) : translated;
  }
}
