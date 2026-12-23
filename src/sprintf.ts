/**
 * sprintf() for JavaScript 0.7-beta1
 * http://www.diveintojavascript.com/projects/javascript-sprintf
 *
 * Copyright (c) Alexandru Marasteanu <alexaholic [at) gmail (dot] com>
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *     * Redistributions of source code must retain the above copyright
 *       notice, this list of conditions and the following disclaimer.
 *     * Redistributions in binary form must reproduce the above copyright
 *       notice, this list of conditions and the following disclaimer in the
 *       documentation and/or other materials provided with the distribution.
 *     * Neither the name of sprintf() for JavaScript nor the
 *       names of its contributors may be used to endorse or promote products
 *       derived from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL Alexandru Marasteanu BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 *
 * Jed edit: undefined / null arguments are formatted as empty strings.
 * TS port edit: errors are thrown as `Error` instances (were plain strings).
 */

/** One parsed placeholder. Indices mirror the regexp groups of the original. */
interface Placeholder {
  /** 1: explicit positional index */
  position: string | undefined;
  /** 2: named keyword path, e.g. `user.name` -> ['user', 'name'] */
  names: string[] | undefined;
  /** 3: '+' flag */
  plus: string | undefined;
  /** 4: padding spec: '0' or "'c" */
  pad: string | undefined;
  /** 5: '-' left-justify flag */
  left: string | undefined;
  /** 6: width */
  width: string | undefined;
  /** 7: precision */
  precision: string | undefined;
  /** 8: conversion type */
  type: string;
}

type ParseNode = string | Placeholder;

const PLACEHOLDER_RE =
  /^%(?:([1-9]\d*)\$|\(([^)]+)\))?(\+)?(0|'[^$])?(-)?(\d+)?(?:\.(\d+))?([b-fosuxX])/;

/** A compiled format: takes the call arguments, returns the final string. */
type Compiled = (args: unknown[]) => string;
type Formatter = (args: unknown[]) => string;

/** Compiled formats by format string: each format is parsed and compiled once. */
const compiledCache = new Map<string, Compiled>();

function typeOf(value: unknown): string {
  // Cheap path for the common primitives; toString tag only for objects.
  switch (typeof value) {
    case 'number':
      return 'number';
    case 'string':
      return 'string';
    case 'undefined':
      return 'undefined';
    default:
      return Object.prototype.toString.call(value).slice(8, -1).toLowerCase();
  }
}

function parseFieldPath(path: string): string[] {
  let match = /^([a-z_][a-z_\d]*)/i.exec(path);
  if (match === null) {
    throw new Error('[sprintf] huh?');
  }
  const fields = [match[1] as string];
  let rest = path.substring(match[0].length);
  while (rest !== '') {
    if ((match = /^\.([a-z_][a-z_\d]*)/i.exec(rest)) !== null) {
      fields.push(match[1] as string);
    } else if ((match = /^\[(\d+)\]/.exec(rest)) !== null) {
      fields.push(match[1] as string);
    } else {
      throw new Error('[sprintf] huh?');
    }
    rest = rest.substring(match[0].length);
  }
  return fields;
}

function parse(format: string): ParseNode[] {
  const tree: ParseNode[] = [];
  let remaining = format;
  let usedNamed = false;
  let usedPositional = false;
  while (remaining) {
    let match: RegExpExecArray | null;
    if ((match = /^[^%]+/.exec(remaining)) !== null) {
      tree.push(match[0]);
    } else if ((match = /^%{2}/.exec(remaining)) !== null) {
      tree.push('%');
    } else if ((match = PLACEHOLDER_RE.exec(remaining)) !== null) {
      let names: string[] | undefined;
      if (match[2]) {
        usedNamed = true;
        names = parseFieldPath(match[2]);
      } else {
        usedPositional = true;
      }
      if (usedNamed && usedPositional) {
        throw new Error(
          '[sprintf] mixing positional and named placeholders is not (yet) supported'
        );
      }
      tree.push({
        position: match[1],
        names,
        plus: match[3],
        pad: match[4],
        left: match[5],
        width: match[6],
        precision: match[7],
        type: match[8] as string
      });
    } else {
      throw new Error('[sprintf] huh?');
    }
    remaining = remaining.substring(match[0].length);
  }
  return tree;
}

function makeArgumentReader(
  node: Placeholder,
  implicitIndex: number
): (args: unknown[]) => unknown {
  if (node.names) {
    const names = node.names;
    return (args) => {
      let arg: unknown = args[0];
      for (const name of names) {
        if (!Object.prototype.hasOwnProperty.call(arg, name)) {
          throw new Error(`[sprintf] property "${name}" does not exist`);
        }
        arg = (arg as Record<string, unknown>)[name];
      }
      return arg;
    };
  }
  const index = node.position ? Number(node.position) - 1 : implicitIndex;
  return (args) => args[index];
}

function makeConverter(
  type: string,
  precision: number | undefined
): (arg: unknown) => string | number {
  switch (type) {
    case 'b':
      return (arg) => (arg as number).toString(2);
    case 'c':
      return (arg) => String.fromCharCode(arg as number);
    case 'd':
      return (arg) => parseInt(String(arg), 10);
    case 'e':
      return precision !== undefined
        ? (arg) => (arg as number).toExponential(precision)
        : (arg) => (arg as number).toExponential();
    case 'f':
      return precision !== undefined
        ? (arg) => parseFloat(String(arg)).toFixed(precision)
        : (arg) => parseFloat(String(arg));
    case 'o':
      return (arg) => (arg as number).toString(8);
    case 's':
      return (arg) => {
        const text = String(arg);
        return text && precision !== undefined
          ? text.substring(0, precision)
          : text;
      };
    case 'u':
      return (arg) => Math.abs(arg as number);
    case 'x':
      return (arg) => (arg as number).toString(16);
    case 'X':
      return (arg) => (arg as number).toString(16).toUpperCase();
    default:
      return (arg) => arg as string;
  }
}

function notANumber(arg: unknown): never {
  throw new Error(`[sprintf] expecting number but found ${typeOf(arg)}`);
}

/** Resolve everything that does not depend on the arguments once, at compile time. */
function compilePlaceholder(
  node: Placeholder,
  implicitIndex: number
): Formatter {
  const isString = node.type === 's';
  const signed = node.type === 'd' || node.type === 'e' || node.type === 'f';
  const forceSign = signed && Boolean(node.plus);
  const hasWidth = node.width !== undefined;
  const hasPrecision = node.precision !== undefined;

  // The two overwhelmingly common placeholders get dedicated closures.
  if (!node.names && !forceSign && !hasWidth && !hasPrecision) {
    const index = node.position ? Number(node.position) - 1 : implicitIndex;
    if (isString) {
      return (args) => {
        const arg = args[index];
        return arg === undefined || arg === null ? '' : String(arg);
      };
    }
    if (node.type === 'd') {
      return (args) => {
        const arg = args[index];
        if (typeof arg !== 'number' && typeOf(arg) !== 'number') {
          notANumber(arg);
        }
        return '' + parseInt(String(arg), 10);
      };
    }
  }

  const readArgument = makeArgumentReader(node, implicitIndex);
  const convert = makeConverter(
    node.type,
    hasPrecision ? Number(node.precision) : undefined
  );
  const width = hasWidth ? Number(node.width) : 0;
  const padCharacter = node.pad
    ? node.pad === '0'
      ? '0'
      : node.pad.charAt(1)
    : ' ';
  const leftJustify = Boolean(node.left);

  return (args) => {
    let arg = readArgument(args);
    if (!isString && typeof arg !== 'number' && typeOf(arg) !== 'number') {
      notANumber(arg);
    }
    if (arg === undefined || arg === null) {
      arg = '';
    }
    let value = convert(arg);
    if (forceSign && (value as number) >= 0) {
      value = '+' + value;
    }
    if (!hasWidth) {
      return '' + value;
    }
    const padding = padCharacter.repeat(
      Math.max(width - String(value).length, 0)
    );
    return leftJustify ? value + padding : padding + value;
  };
}

function compile(tree: ParseNode[]): Compiled {
  const parts: (string | Formatter)[] = [];
  let implicitIndex = 0;
  for (const node of tree) {
    const last = parts.length - 1;
    if (typeof node === 'string') {
      const previous = parts[last];
      if (typeof previous === 'string') {
        parts[last] = previous + node;
      } else {
        parts.push(node);
      }
      continue;
    }
    const isImplicit = !node.names && !node.position;
    parts.push(compilePlaceholder(node, implicitIndex));
    if (isImplicit) {
      implicitIndex++;
    }
  }

  // Static message (frenchkiss idea): nothing to interpolate, return a constant.
  if (parts.length === 0) {
    return () => '';
  }
  const only = parts[0] as string | Formatter;
  if (parts.length === 1) {
    if (typeof only === 'string') {
      return () => only;
    }
    return only;
  }
  return (args) => {
    let output = '';
    for (const part of parts) {
      output += typeof part === 'string' ? part : part(args);
    }
    return output;
  };
}

/** printf-style formatting with positional (`%s`, `%1$s`) and named (`%(a.b)s`) placeholders. */
export function sprintf(fmt: string, ...args: unknown[]): string {
  let compiled = compiledCache.get(fmt);
  if (compiled === undefined) {
    compiled = compile(parse(fmt));
    compiledCache.set(fmt, compiled);
  }
  return compiled(args);
}

/** Like {@link sprintf}, but takes the arguments as an array. */
export function vsprintf(fmt: string, args: unknown[]): string {
  return sprintf(fmt, ...args);
}
