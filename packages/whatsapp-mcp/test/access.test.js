import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Policy } from '../src/access/policy.js';
import { Scope, parseScopeList } from '../src/access/scope.js';
import { digits, phoneJid, jidUser, normalizeJid, isGroupJid } from '../src/phone.js';

const policy = new Policy({
  numbers: { allow: ['+420*', '+49 170 1234567'], deny: ['+420800*', '+420777000111'] },
  groups: { allow: ['Family', '111@g.us'], deny: ['Spam'] },
});

test('phone helpers keep digits, drop device suffixes and reject junk', () => {
  assert.equal(digits('+420 777-123 456'), '420777123456');
  assert.equal(phoneJid('+420777123456'), '420777123456@s.whatsapp.net');
  assert.equal(jidUser('420777123456:12@s.whatsapp.net'), '420777123456');
  assert.equal(normalizeJid('123:4@lid'), '123@lid');
  assert.ok(isGroupJid('111@g.us'));
  assert.throws(() => digits('abc'), { code: 'BAD_INPUT' });
});

test('policy: allow by prefix or exact, deny wins, default deny', () => {
  assert.ok(policy.allowsNumber('420777123456'));
  assert.ok(policy.allowsNumber('491701234567'));
  assert.ok(!policy.allowsNumber('420800123456'), 'deny prefix wins');
  assert.ok(!policy.allowsNumber('420777000111'), 'deny exact wins');
  assert.ok(!policy.allowsNumber('441234567890'), 'not listed is denied');
  assert.ok(!new Policy().allowsNumber('420777123456'), 'empty config denies all');
});

test('policy: groups by name (any case) or id; deny wins', () => {
  assert.ok(policy.allowsGroup({ jid: '999@g.us', name: 'family' }));
  assert.ok(policy.allowsGroup({ jid: '111@g.us', name: 'Whatever' }));
  assert.ok(!policy.allowsGroup({ jid: '222@g.us', name: 'Work' }));
  const p = new Policy({ groups: { allow: ['*'], deny: ['spam'] } });
  assert.ok(!p.allowsGroup({ jid: '1@g.us', name: 'SPAM' }));
});

test('scope parses a comma list and rejects bad patterns', () => {
  const s = parseScopeList('+420777123456, group:Family ,group:111@g.us');
  assert.equal(s.numbers.length, 1);
  assert.equal(s.groups.length, 2);
  assert.throws(() => parseScopeList('hello'), { code: 'BAD_INPUT' });
});

test('scope access needs both the scope and the policy', () => {
  const scope = new Scope(policy, '+420777*,group:Family');
  assert.ok(scope.allowsNumber('420777123456'));
  assert.ok(!scope.allowsNumber('420777000111'), 'policy deny still applies inside a scope prefix');
  assert.ok(!scope.allowsNumber('420606123456'), 'allowed by policy but not declared');
  assert.ok(scope.allowsGroup({ jid: '5@g.us', name: 'Family' }));
  assert.ok(!scope.allowsGroup({ jid: '111@g.us', name: 'Other' }), 'allowed by policy but not declared');
});

test('scope asking for more than the policy is refused up front, listing every refusal', () => {
  assert.throws(
    () => new Scope(policy, '+420777123456,+441234567890,+420800111222,group:Work,*'),
    (err) => {
      assert.equal(err.code, 'ACCESS_DENIED');
      assert.deepEqual(err.details.refused, ['+441234567890', '+420800111222', '*', 'group:Work']);
      return true;
    },
  );
  assert.throws(() => new Scope(policy, '+4*'), { code: 'ACCESS_DENIED' }, 'prefix wider than the allowlist');
});

test('scope resolves a declared group name against a jid allowlist', () => {
  const findGroup = (p) => (p.name === 'board' ? { jid: '111@g.us', name: 'Board' } : null);
  const scope = new Scope(policy, 'group:Board', { findGroup });
  assert.ok(scope.allowsGroup({ jid: '111@g.us', name: 'Board' }));
  assert.throws(() => new Scope(policy, 'group:Unknown', { findGroup }), { code: 'ACCESS_DENIED' });
});
