import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import {
  hasAllowedModExtension,
  hashPasswordScrypt,
  isPublicExternalUrl,
  isValidSafeFileName,
  normalizeHttpUrl,
  resolveSafePath,
  signSessionToken,
  verifyPasswordScrypt,
  verifyPlainPasscodeTimingSafe,
  verifySessionToken,
} from './security';

test('resolveSafePath allows confined paths and blocks traversal attacks', () => {
  const base = path.resolve('/tmp/gta-test-game-files');
  const ok = resolveSafePath(base, 'scripts', 'indian_traffic.ini');
  assert.equal(ok, path.join(base, 'scripts', 'indian_traffic.ini'));

  assert.throws(() => resolveSafePath(base, '..', 'secret.txt'), /traversal/i);
  assert.throws(() => resolveSafePath(base, 'scripts', '../../etc/passwd'), /traversal/i);
  assert.throws(() => resolveSafePath(base, '/etc/passwd'), /traversal/i);
  assert.throws(() => resolveSafePath(base, 'a\\b.ini'), /traversal/i);
  assert.throws(() => resolveSafePath(base, 'bad\0name.ini'), /traversal/i);
});

test('isValidSafeFileName and hasAllowedModExtension filter dangerous files', () => {
  assert.equal(isValidSafeFileName('indian_traffic.ini'), true);
  assert.equal(isValidSafeFileName('../evil.ini'), false);
  assert.equal(isValidSafeFileName('.hidden'), false);
  assert.equal(hasAllowedModExtension('handling.meta'), true);
  assert.equal(hasAllowedModExtension('pack.zip'), true);
  assert.equal(hasAllowedModExtension('malware.exe'), false);
  assert.equal(hasAllowedModExtension('script.sh'), false);
});

test('normalizeHttpUrl safely formats bharat-i.ai.studio and blocks javascript URLs', () => {
  assert.equal(normalizeHttpUrl('bharat-i.ai.studio'), 'https://bharat-i.ai.studio');
  assert.equal(normalizeHttpUrl('https://bharat-i.ai.studio/play'), 'https://bharat-i.ai.studio/play');
  assert.equal(normalizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(normalizeHttpUrl('data:text/html,hi'), null);
  assert.equal(normalizeHttpUrl('not a domain'), null);
});

test('isPublicExternalUrl allows public hosts and blocks loopback/private targets', () => {
  assert.equal(isPublicExternalUrl('https://bharat-i.ai.studio'), 'https://bharat-i.ai.studio');
  assert.equal(isPublicExternalUrl('http://localhost:3000'), null);
  assert.equal(isPublicExternalUrl('http://127.0.0.1:8080'), null);
  assert.equal(isPublicExternalUrl('http://169.254.169.254/latest/meta-data'), null);
  assert.equal(isPublicExternalUrl('http://10.0.0.5'), null);
  assert.equal(isPublicExternalUrl('http://192.168.1.10'), null);
  assert.equal(isPublicExternalUrl('http://172.16.0.1'), null);
  assert.equal(isPublicExternalUrl('https://service.internal'), null);
});

test('scrypt password hashing and verification work accurately', () => {
  const { hash, salt } = hashPasswordScrypt('MyStrongPass#2026');
  assert.equal(verifyPasswordScrypt('MyStrongPass#2026', hash, salt), true);
  assert.equal(verifyPasswordScrypt('WrongPassword', hash, salt), false);
});

test('timing-safe passcode check works accurately', () => {
  assert.equal(verifyPlainPasscodeTimingSafe('alpha-123', 'alpha-123'), true);
  assert.equal(verifyPlainPasscodeTimingSafe('alpha-124', 'alpha-123'), false);
});

test('HMAC bearer tokens sign, verify, reject tampering, and respect revocation', () => {
  const secret = crypto.randomBytes(32);
  const revoked = new Set<string>();
  const { token, payload } = signSessionToken(secret, 'admin');

  const verified = verifySessionToken(token, secret, revoked);
  assert.ok(verified);
  assert.equal(verified?.role, 'admin');

  const tampered = token.slice(0, -2) + 'xx';
  assert.equal(verifySessionToken(tampered, secret, revoked), null);

  const otherSecret = crypto.randomBytes(32);
  assert.equal(verifySessionToken(token, otherSecret, revoked), null);

  revoked.add(payload.jti);
  assert.equal(verifySessionToken(token, secret, revoked), null);
});
