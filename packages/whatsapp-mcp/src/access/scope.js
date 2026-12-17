// A session's declared scope: the numbers and groups it says up front it
// will touch. Access needs both the scope and the config policy to agree.
// Declaring anything the policy would refuse fails the whole scope at once.
import { accessDenied, badInput } from '../errors.js';
import { parseNumberPattern, numberMatches, numberCovers, parseGroupPattern, groupMatches } from './patterns.js';

const GROUP_PREFIX = 'group:';

// "+420777123456, group:Family" or ["+420777123456", "group:Family"]
export function parseScopeList(input) {
  const items = Array.isArray(input) ? input : String(input ?? '').split(',');
  const numbers = [];
  const groups = [];
  for (const raw of items.map((s) => String(s).trim()).filter(Boolean)) {
    if (raw.toLowerCase().startsWith(GROUP_PREFIX)) groups.push(parseGroupPattern(raw.slice(GROUP_PREFIX.length)));
    else numbers.push(parseNumberPattern(raw));
  }
  return { numbers, groups };
}

export class Scope {
  // findGroup(pattern) -> { jid, name } | null resolves a declared group
  // against known groups, so a name can be checked against a jid allowlist.
  constructor(policy, input, { findGroup = () => null } = {}) {
    const { numbers, groups } = parseScopeList(input);
    this.policy = policy;
    this.numbers = numbers;
    this.groups = groups;
    const refused = [
      ...numbers.filter((p) => !this.#policyCoversNumber(p)),
      ...groups.filter((p) => !this.#policyAllowsDeclaredGroup(p, findGroup)).map((p) => ({ text: GROUP_PREFIX + p.text })),
    ];
    if (refused.length) {
      throw accessDenied('Scope asks for numbers or groups the config does not allow', {
        refused: refused.map((p) => p.text),
      });
    }
  }

  get isEmpty() {
    return this.numbers.length === 0 && this.groups.length === 0;
  }

  allowsNumber(d) {
    return this.numbers.some((p) => numberMatches(p, d)) && this.policy.allowsNumber(d);
  }

  allowsGroup(group) {
    return this.groups.some((p) => groupMatches(p, group)) && this.policy.allowsGroup(group);
  }

  describe() {
    return {
      numbers: this.numbers.map((p) => p.text),
      groups: this.groups.map((p) => GROUP_PREFIX + p.text),
    };
  }

  #policyCoversNumber(pattern) {
    if (pattern.any || pattern.prefix) return this.policy.numberAllow.some((a) => numberCovers(a, pattern));
    return this.policy.allowsNumber(pattern.digits);
  }

  #policyAllowsDeclaredGroup(pattern, findGroup) {
    if (pattern.any) return this.policy.groupAllow.some((a) => a.any);
    const known = findGroup(pattern);
    const group = known || { jid: pattern.jid, name: pattern.jid ? undefined : pattern.text };
    return this.policy.allowsGroup(group);
  }
}

export function requireScope(scope) {
  if (!scope || scope.isEmpty) {
    throw badInput('No scope declared. Declare the numbers and groups you need (e.g. "+420777123456,group:Family").');
  }
  return scope;
}
