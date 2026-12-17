// Checks tool arguments against the small JSON Schema subset the tool table
// uses (object, required, string/integer/number/boolean/array, enum), so a
// bad call fails with a message naming the field.
import { badInput } from '../errors.js';

const isType = {
  string: (v) => typeof v === 'string',
  integer: (v) => Number.isInteger(v),
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  boolean: (v) => typeof v === 'boolean',
  array: (v) => Array.isArray(v),
};

function checkValue(name, spec, value) {
  const types = [].concat(spec.type);
  if (!types.some((t) => isType[t](value))) throw badInput(`${name} must be ${types.join(' or ')}`);
  if (spec.enum && !spec.enum.includes(value)) throw badInput(`${name} must be one of: ${spec.enum.join(', ')}`);
  if (Array.isArray(value) && spec.items) value.forEach((v, i) => checkValue(`${name}[${i}]`, spec.items, v));
}

export function validateArgs(schema, args) {
  if (args === undefined || args === null) args = {};
  if (typeof args !== 'object' || Array.isArray(args)) throw badInput('Arguments must be a JSON object');
  for (const name of schema.required || []) {
    if (args[name] === undefined) throw badInput(`Missing required argument: ${name}`);
  }
  for (const [name, value] of Object.entries(args)) {
    const spec = schema.properties?.[name];
    if (!spec) throw badInput(`Unknown argument: ${name}`);
    checkValue(name, spec, value);
  }
  return args;
}
