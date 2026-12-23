import type { PluralAst } from '../types';

/** Evaluate a plural AST for the given `n`. Returns a number or boolean. */
export function interpret(ast: PluralAst): (n: number) => number | boolean {
  return (n) => {
    switch (ast.type) {
      case 'GROUP':
        return interpret(ast.expr)(n);
      case 'TERNARY':
        return interpret(ast.expr)(n)
          ? interpret(ast.truthy)(n)
          : interpret(ast.falsey)(n);
      case 'OR':
        return interpret(ast.left)(n) || interpret(ast.right)(n);
      case 'AND':
        return interpret(ast.left)(n) && interpret(ast.right)(n);
      case 'LT':
        return interpret(ast.left)(n) < interpret(ast.right)(n);
      case 'GT':
        return interpret(ast.left)(n) > interpret(ast.right)(n);
      case 'LTE':
        return interpret(ast.left)(n) <= interpret(ast.right)(n);
      case 'GTE':
        return interpret(ast.left)(n) >= interpret(ast.right)(n);
      case 'EQ':
        return interpret(ast.left)(n) == interpret(ast.right)(n);
      case 'NEQ':
        return interpret(ast.left)(n) != interpret(ast.right)(n);
      case 'MOD':
        return Number(interpret(ast.left)(n)) % Number(interpret(ast.right)(n));
      case 'VAR':
        return n;
      case 'NUM':
        return ast.val;
      default:
        throw new Error('Invalid Token found.');
    }
  };
}
