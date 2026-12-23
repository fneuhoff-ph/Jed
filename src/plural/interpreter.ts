import type { PluralAst } from '../types';

type Evaluator = (n: number) => number | boolean;

/**
 * Compile a plural AST once into a tree of closures. Evaluating the result
 * allocates nothing and does no per-call dispatch on `ast.type`.
 */
function build(ast: PluralAst): Evaluator {
  switch (ast.type) {
    case 'GROUP':
      return build(ast.expr);
    case 'VAR':
      return (n) => n;
    case 'NUM': {
      const value = ast.val;
      return () => value;
    }
    case 'TERNARY': {
      const test = build(ast.expr);
      const truthy = build(ast.truthy);
      const falsey = build(ast.falsey);
      return (n) => (test(n) ? truthy(n) : falsey(n));
    }
    case 'OR': {
      const left = build(ast.left);
      const right = build(ast.right);
      return (n) => left(n) || right(n);
    }
    case 'AND': {
      const left = build(ast.left);
      const right = build(ast.right);
      return (n) => left(n) && right(n);
    }
    case 'LT': {
      const left = build(ast.left);
      const right = build(ast.right);
      return (n) => left(n) < right(n);
    }
    case 'GT': {
      const left = build(ast.left);
      const right = build(ast.right);
      return (n) => left(n) > right(n);
    }
    case 'LTE': {
      const left = build(ast.left);
      const right = build(ast.right);
      return (n) => left(n) <= right(n);
    }
    case 'GTE': {
      const left = build(ast.left);
      const right = build(ast.right);
      return (n) => left(n) >= right(n);
    }
    case 'EQ': {
      const left = build(ast.left);
      const right = build(ast.right);
      return (n) => left(n) == right(n);
    }
    case 'NEQ': {
      const left = build(ast.left);
      const right = build(ast.right);
      return (n) => left(n) != right(n);
    }
    case 'MOD': {
      const left = build(ast.left);
      const right = build(ast.right);
      return (n) => Number(left(n)) % Number(right(n));
    }
    default:
      throw new Error('Invalid Token found.');
  }
}

/** Turn a plural AST into an evaluator (`n -> number | boolean`). */
export function interpret(ast: PluralAst): Evaluator {
  return build(ast);
}
