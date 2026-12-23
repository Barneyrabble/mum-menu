// Dev-only helpers shared by scripts/*.mjs. Node >= 20, zero deps.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = join(ROOT, 'data');

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function listJson(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => join(dir, f));
}

export const stem = (path) => basename(path).replace(/\.json$/, '');

// Minimal JSON Schema (draft 2020-12 subset) validator: covers every keyword our schemas use.
// Returns [{ path, reason }].
export function validateSchema(schema, value, path = '') {
  const errs = [];
  const at = path || '(root)';
  const typeOf = (v) =>
    v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
  const matchesType = (t, v) => {
    const actual = typeOf(v);
    return t === actual || (t === 'number' && actual === 'integer');
  };

  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(t, value))) {
      errs.push({ path: at, reason: `expected ${types.join('|')}, got ${typeOf(value)}` });
      return errs;
    }
  }
  if ('const' in schema && value !== schema.const)
    errs.push({ path: at, reason: `must equal ${JSON.stringify(schema.const)}` });
  if (schema.enum && !schema.enum.includes(value))
    errs.push({ path: at, reason: `must be one of ${schema.enum.join(', ')} (got ${JSON.stringify(value)})` });

  if (typeof value === 'string') {
    if (schema.minLength != null && [...value].length < schema.minLength)
      errs.push({ path: at, reason: `shorter than ${schema.minLength} chars` });
    if (schema.maxLength != null && [...value].length > schema.maxLength)
      errs.push({ path: at, reason: `longer than ${schema.maxLength} chars (${[...value].length})` });
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value))
      errs.push({ path: at, reason: `does not match ${schema.pattern}` });
    if (schema.format === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value))
      errs.push({ path: at, reason: 'not a YYYY-MM-DD date' });
  }
  if (typeof value === 'number') {
    if (schema.minimum != null && value < schema.minimum) errs.push({ path: at, reason: `below ${schema.minimum}` });
    if (schema.maximum != null && value > schema.maximum) errs.push({ path: at, reason: `above ${schema.maximum}` });
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems)
      errs.push({ path: at, reason: `needs at least ${schema.minItems} items (has ${value.length})` });
    if (schema.maxItems != null && value.length > schema.maxItems)
      errs.push({ path: at, reason: `allows at most ${schema.maxItems} items (has ${value.length})` });
    if (schema.uniqueItems) {
      const seen = new Set();
      value.forEach((v, i) => {
        const k = JSON.stringify(v);
        if (seen.has(k)) errs.push({ path: `${path}[${i}]`, reason: `duplicate item ${k}` });
        seen.add(k);
      });
    }
    if (schema.items) value.forEach((v, i) => errs.push(...validateSchema(schema.items, v, `${path}[${i}]`)));
  }
  if (typeOf(value) === 'object') {
    for (const req of schema.required || [])
      if (!(req in value)) errs.push({ path: path ? `${path}.${req}` : req, reason: 'required field missing' });
    const props = schema.properties || {};
    for (const [k, v] of Object.entries(value)) {
      const p = path ? `${path}.${k}` : k;
      if (props[k]) errs.push(...validateSchema(props[k], v, p));
      else if (schema.additionalProperties === false) errs.push({ path: p, reason: 'unknown field' });
    }
  }
  return errs;
}
