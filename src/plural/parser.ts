import type { PluralAst } from '../types';

type Token = { kind: string; text: string };

// Longest operators first so `<=` wins over `<`.
const OPERATORS = [
  '||',
  '&&',
  '<=',
  '>=',
  '!=',
  '==',
  '?',
  ':',
  '<',
  '>',
  '%',
  '(',
  ')'
];

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let position = 0;
  while (position < source.length) {
    const char = source.charAt(position);
    if (/\s/.test(char)) {
      position++;
      continue;
    }
    const number = /^[0-9]+(?:\.[0-9]+)?\b/.exec(source.substring(position));
    if (number) {
      tokens.push({ kind: 'NUMBER', text: number[0] });
      position += number[0].length;
      continue;
    }
    if (char === 'n') {
      tokens.push({ kind: 'n', text: char });
      position++;
      continue;
    }
    const operator = OPERATORS.find((candidate) =>
      source.startsWith(candidate, position)
    );
    if (operator) {
      tokens.push({ kind: operator, text: operator });
      position += operator.length;
      continue;
    }
    throw new Error(
      `Parse error: unexpected character '${char}' at position ${position}`
    );
  }
  tokens.push({ kind: 'EOF', text: '' });
  return tokens;
}

const BINARY_TYPES: Record<string, 'LT' | 'GT' | 'LTE' | 'GTE' | 'EQ' | 'NEQ'> =
  {
    '<': 'LT',
    '>': 'GT',
    '<=': 'LTE',
    '>=': 'GTE',
    '==': 'EQ',
    '!=': 'NEQ'
  };

/**
 * Recursive-descent parser for the C-like plural expression subset.
 * Precedence (low to high): `?:` (right), `||`, `&&`, comparisons (left), `%` (left).
 */
class PluralParser {
  private index = 0;

  constructor(private readonly tokens: Token[]) {}

  parseExpressions(): PluralAst {
    const expr = this.parseTernary();
    this.expect('EOF');
    return { type: 'GROUP', expr };
  }

  private peek(): Token {
    return this.tokens[this.index] as Token;
  }

  private expect(kind: string): void {
    const token = this.peek();
    if (token.kind !== kind) {
      throw new Error(
        `Parse error: expected '${kind}' but found '${token.kind}'`
      );
    }
    this.index++;
  }

  private parseTernary(): PluralAst {
    const expr = this.parseOr();
    if (this.peek().kind !== '?') {
      return expr;
    }
    this.index++;
    const truthy = this.parseTernary();
    this.expect(':');
    const falsey = this.parseTernary();
    return { type: 'TERNARY', expr, truthy, falsey };
  }

  private parseOr(): PluralAst {
    let left = this.parseAnd();
    while (this.peek().kind === '||') {
      this.index++;
      left = { type: 'OR', left, right: this.parseAnd() };
    }
    return left;
  }

  private parseAnd(): PluralAst {
    let left = this.parseComparison();
    while (this.peek().kind === '&&') {
      this.index++;
      left = { type: 'AND', left, right: this.parseComparison() };
    }
    return left;
  }

  private parseComparison(): PluralAst {
    let left = this.parseModulo();
    for (;;) {
      const type = BINARY_TYPES[this.peek().kind];
      if (!type) {
        return left;
      }
      this.index++;
      left = { type, left, right: this.parseModulo() };
    }
  }

  private parseModulo(): PluralAst {
    let left = this.parsePrimary();
    while (this.peek().kind === '%') {
      this.index++;
      left = { type: 'MOD', left, right: this.parsePrimary() };
    }
    return left;
  }

  private parsePrimary(): PluralAst {
    const token = this.peek();
    switch (token.kind) {
      case '(': {
        this.index++;
        const expr = this.parseTernary();
        this.expect(')');
        return { type: 'GROUP', expr };
      }
      case 'n':
        this.index++;
        return { type: 'VAR' };
      case 'NUMBER':
        this.index++;
        return { type: 'NUM', val: Number(token.text) };
      default:
        throw new Error(`Parse error: unexpected token '${token.kind}'`);
    }
  }
}

/** Parse a bare plural expression (e.g. `n != 1`) into an AST. */
export function parseExpression(source: string): PluralAst {
  return new PluralParser(tokenize(source)).parseExpressions();
}
