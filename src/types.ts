/** Metadata stored under the empty-string key of a domain. */
export interface DomainMeta {
  domain?: string;
  lang?: string;
  plural_forms?: string;
  'plural-forms'?: string;
  'Plural-Forms'?: string;
  [key: string]: unknown;
}

/** Messages of one text domain: msgid (optionally prefixed by context) -> translations. */
export type Domain = { '': DomainMeta } & Record<string, string[] | DomainMeta>;

export type LocaleData = Record<string, Domain>;

export interface JedOptions {
  locale_data?: LocaleData;
  domain?: string;
  debug?: boolean;
  missing_key_callback?: (key: string, domain: string) => void;
}

/** AST of a gettext plural-forms expression. */
export type PluralAst =
  | { type: 'GROUP'; expr: PluralAst }
  | { type: 'TERNARY'; expr: PluralAst; truthy: PluralAst; falsey: PluralAst }
  | {
      type: 'OR' | 'AND' | 'LT' | 'GT' | 'LTE' | 'GTE' | 'EQ' | 'NEQ' | 'MOD';
      left: PluralAst;
      right: PluralAst;
    }
  | { type: 'VAR' }
  | { type: 'NUM'; val: number };
