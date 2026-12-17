// The config's allow/deny lists: what is reachable at all. Deny wins over
// allow, and anything not allowed is denied.
import { parseNumberPattern, numberMatches, parseGroupPattern, groupMatches } from './patterns.js';

export class Policy {
  constructor({ numbers = {}, groups = {} } = {}) {
    this.numberAllow = (numbers.allow || []).map(parseNumberPattern);
    this.numberDeny = (numbers.deny || []).map(parseNumberPattern);
    this.groupAllow = (groups.allow || []).map(parseGroupPattern);
    this.groupDeny = (groups.deny || []).map(parseGroupPattern);
  }

  allowsNumber(d) {
    if (this.numberDeny.some((p) => numberMatches(p, d))) return false;
    return this.numberAllow.some((p) => numberMatches(p, d));
  }

  // group = { jid, name }
  allowsGroup(group) {
    if (this.groupDeny.some((p) => groupMatches(p, group))) return false;
    return this.groupAllow.some((p) => groupMatches(p, group));
  }

  describe() {
    const texts = (list) => list.map((p) => p.text);
    return {
      numbers: { allow: texts(this.numberAllow), deny: texts(this.numberDeny) },
      groups: { allow: texts(this.groupAllow), deny: texts(this.groupDeny) },
    };
  }
}
