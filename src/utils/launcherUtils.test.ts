import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterGameFiles,
  filterMods,
  formatByteSize,
  getDisplayHost,
  isOwnerUser,
  isSafeHttpUrl,
  resolveRedirectLink,
  sanitizeSlug,
  validateGameFileInput,
  validateModInput,
  validateRedirectLinkInput,
} from './launcherUtils';
import { DEFAULT_GAME_FILES, DEFAULT_LINKS, DEFAULT_MODS } from '../data/seedData';

test('isOwnerUser only grants owner access to verified owner email', () => {
  assert.equal(
    isOwnerUser({ email: 'rudraparekh2932@gmail.com', emailVerified: true }),
    true
  );
  assert.equal(
    isOwnerUser({ email: 'RUDRAPAREKH2932@GMAIL.COM', emailVerified: true }),
    true
  );
  assert.equal(
    isOwnerUser({ email: 'rudraparekh2932@gmail.com', emailVerified: false }),
    false
  );
  assert.equal(
    isOwnerUser({ email: 'guest@example.com', emailVerified: true }),
    false
  );
  assert.equal(isOwnerUser(null), false);
});

test('isSafeHttpUrl allows http/https and blocks dangerous schemes', () => {
  assert.equal(isSafeHttpUrl('https://example.com/game'), true);
  assert.equal(isSafeHttpUrl('http://localhost:8080/pack'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl('ftp://files.example.com/a'), false);
  assert.equal(isSafeHttpUrl('not-a-url'), false);
});

test('sanitizeSlug normalizes slugs safely', () => {
  assert.equal(sanitizeSlug('  Play Game! v2  '), 'play-game-v2');
  assert.equal(sanitizeSlug('Mirror---Direct'), 'mirror-direct');
});

test('getDisplayHost strips www prefix cleanly', () => {
  assert.equal(getDisplayHost('https://www.discord.com/invite/test'), 'discord.com');
  assert.equal(getDisplayHost('javascript:void(0)'), 'Invalid URL');
});

test('validateRedirectLinkInput catches invalid slugs and unsafe URLs', () => {
  assert.equal(
    validateRedirectLinkInput({
      slug: 'play',
      label: 'Play Now',
      url: 'https://example.com/play',
      description: 'Main launch link',
    }),
    null
  );
  assert.match(
    validateRedirectLinkInput({
      slug: 'x',
      label: 'Play',
      url: 'https://example.com',
      description: '',
    }) ?? '',
    /Slug/
  );
  assert.match(
    validateRedirectLinkInput({
      slug: 'play',
      label: 'Play',
      url: 'javascript:alert(1)',
      description: '',
    }) ?? '',
    /http/
  );
});

test('validateGameFileInput blocks traversal file names and oversized content', () => {
  assert.equal(
    validateGameFileInput({
      fileName: 'indian_traffic.ini',
      version: '1.4.2',
      sizeLabel: '4.2 KB',
      downloadUrl: '',
      content: '[Traffic]\nGlobalDensity=1.25',
      notes: 'Config file',
    }),
    null
  );
  assert.match(
    validateGameFileInput({
      fileName: '../secret.ini',
      version: '1.0',
      sizeLabel: '1 KB',
      downloadUrl: '',
      content: '',
      notes: '',
    }) ?? '',
    /File name/
  );
  assert.match(
    validateGameFileInput({
      fileName: 'big.txt',
      version: '1.0',
      sizeLabel: '50 KB',
      downloadUrl: '',
      content: 'a'.repeat(40001),
      notes: '',
    }) ?? '',
    /40,000/
  );
});

test('validateModInput validates bounds and URLs', () => {
  assert.equal(
    validateModInput({
      name: 'Mumbai Map',
      version: '1.0',
      author: 'Studio',
      size: '1.2 GB',
      summary: 'Adds coastal map.',
      installPath: 'mods/map',
      downloadUrl: 'https://example.com/map.zip',
      imageUrl: '/src/assets/images/mod_mumbai_map_1798110811114.jpg',
      loadOrder: 10,
    }),
    null
  );
  assert.match(
    validateModInput({
      name: 'Bad',
      version: '1.0',
      author: 'Studio',
      size: '1 MB',
      summary: 'Test',
      installPath: 'mods/bad',
      downloadUrl: 'javascript:bad()',
      imageUrl: '',
      loadOrder: 10,
    }) ?? '',
    /Download URL/
  );
});

test('filterMods filters by category and search and sorts by loadOrder', () => {
  const vehicles = filterMods(DEFAULT_MODS, 'Vehicles', '');
  assert.equal(vehicles.length, 1);
  assert.equal(vehicles[0].id, 'desifleet-vehicles');

  const search = filterMods(DEFAULT_MODS, 'All', 'monsoon');
  assert.equal(search.length, 1);
  assert.equal(search[0].id, 'monsoon-retexture-4k');
});

test('filterGameFiles filters by folder and search', () => {
  const scripts = filterGameFiles(DEFAULT_GAME_FILES, 'scripts', '');
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].fileName, 'indian_traffic.ini');
});

test('resolveRedirectLink resolves safe matching slugs only', () => {
  assert.equal(resolveRedirectLink(DEFAULT_LINKS, 'PLAY')?.id, 'link-play');
  assert.equal(resolveRedirectLink(DEFAULT_LINKS, 'missing'), null);
});

test('formatByteSize formats bytes, KB, and MB accurately', () => {
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
  assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');
});
