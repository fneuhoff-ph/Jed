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

const parseCache = new Map<string, ParseNode[]>();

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

function format(tree: ParseNode[], argv: unknown[]): string {
  let cursor = 1;
  let output = '';
  for (const node of tree) {
    if (typeof node === 'string') {
      output += node;
      continue;
    }
    let arg: unknown;
    if (node.names) {
      arg = argv[cursor];
      for (const name of node.names) {
        if (!Object.prototype.hasOwnProperty.call(arg, name)) {
          throw new Error(`[sprintf] property "${name}" does not exist`);
        }
        arg = (arg as Record<string, unknown>)[name];
      }
    } else if (node.position) {
      arg = argv[Number(node.position)];
    } else {
      arg = argv[cursor++];
    }

    if (/[^s]/.test(node.type) && typeOf(arg) !== 'number') {
      throw new Error(`[sprintf] expecting number but found ${typeOf(arg)}`);
    }

    if (typeof arg === 'undefined' || arg === null) {
      arg = '';
    }

    let value: string | number;
    const numeric = arg as number;
    switch (node.type) {
      case 'b':
        value = numeric.toString(2);
        break;
      case 'c':
        value = String.fromCharCode(numeric);
        break;
      case 'd':
        value = parseInt(String(arg), 10);
        break;
      case 'e':
        value = node.precision
          ? numeric.toExponential(Number(node.precision))
          : numeric.toExponential();
        break;
      case 'f':
        value = node.precision
          ? parseFloat(String(arg)).toFixed(Number(node.precision))
          : parseFloat(String(arg));
        break;
      case 'o':
        value = numeric.toString(8);
        break;
      case 's': {
        const text = String(arg);
        value =
          text && node.precision
            ? text.substring(0, Number(node.precision))
            : text;
        break;
      }
      case 'u':
        value = Math.abs(numeric);
        break;
      case 'x':
        value = numeric.toString(16);
        break;
      case 'X':
        value = numeric.toString(16).toUpperCase();
        break;
      default:
        value = arg as string;
    }
    if (/[def]/.test(node.type) && node.plus && (value as number) >= 0) {
      value = '+' + value;
    }
    const padCharacter = node.pad
      ? node.pad === '0'
        ? '0'
        : node.pad.charAt(1)
      : ' ';
    const padLength = Number(node.width) - String(value).length;
    const padding = node.width
      ? padCharacter.repeat(Math.max(padLength, 0))
      : '';
    output += node.left ? value + padding : padding + value;
  }
  return output;
}

/** printf-style formatting with positional (`%s`, `%1$s`) and named (`%(a.b)s`) placeholders. */
export function sprintf(fmt: string, ...args: unknown[]): string {
  let tree = parseCache.get(fmt);
  if (tree === undefined) {
    tree = parse(fmt);
    parseCache.set(fmt, tree);
  }
  args.unshift(fmt);
  return format(tree, args);
}

/** Like {@link sprintf}, but takes the arguments as an array. */
export function vsprintf(fmt: string, args: unknown[]): string {
  return sprintf(fmt, ...args);
}
