import type { PluralAst } from '../types';
import { interpret } from './interpreter';
import { parseExpression } from './parser';

export const regexps = {
  TRIM_BEG: /^\s\s*/,
  TRIM_END: /\s\s*$/,
  HAS_SEMICOLON: /;\s*$/,
  NPLURALS: /nplurals=(\d+);/,
  PLURAL: /plural=(.*);/
};

/** Pull the bare `plural=...` expression out of a full Plural-Forms header value. */
export function extractPluralExpr(header: string): string {
  let text = header.replace(regexps.TRIM_BEG, '').replace(regexps.TRIM_END, '');
  if (!regexps.HAS_SEMICOLON.test(text)) {
    text = text.concat(';');
  }
  const nPluralsMatch = text.match(regexps.NPLURALS);
  if (!nPluralsMatch || nPluralsMatch.length <= 1) {
    throw new Error('nplurals not found in plural_forms string: ' + text);
  }
  text = text.replace(regexps.NPLURALS, '');
  const pluralMatch = text.match(regexps.PLURAL);
  if (!(pluralMatch && pluralMatch.length > 1)) {
    throw new Error('`plural` expression not found: ' + text);
  }
  return pluralMatch[1] as string;
}

export function parse(header: string): PluralAst {
  return parseExpression(extractPluralExpr(header));
}

/** Compile a Plural-Forms header into `n -> plural index`. */
export function compile(header: string): (n: number) => number {
  const evaluate = interpret(parse(header));
  return (n) => {
    const value = evaluate(n);
    return value === true ? 1 : value ? (value as number) : 0;
  };
}

export const PF = {
  parse,
  compile,
  interpreter: interpret,
  extractPluralExpr,
  regexps,
  parser: { parse: parseExpression }
};
