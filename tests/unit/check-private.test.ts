import { expect, test } from 'vitest';
import { allowedPerson, findPrivate, staysHere } from '../../scripts/check-private.ts';

const at = '@';
test.each([
  ['someone' + at + 'example.com', ['email']],
  ['123+someone' + at + 'users.noreply.github.com', []],
  ['noreply' + at + 'anthropic.com', []],
  ['someone' + at + 'anthropic.com', ['email']],
  ['C:' + '\\Users\\someone\\x', ['local-path']],
  ['C:/Us' + 'ers/someone/x', ['local-path']],
  ['see G:' + '\\some folder\\x', ['local-path']],
  ['"d:' + '\\\\work\\\\x"', ['local-path']],
  ['/ho' + 'me/someone/x', ['local-path']],
  ['https://ficcc.github.io/wombat-australia/', []],
  ['ghp' + '_' + 'a'.repeat(36), ['token']],
  ['-----BEGIN RSA ' + 'PRIVATE KEY-----', ['token']],
  ['Jørgensen and others, 2021', []],
])('%s', (text, kinds) => { expect(findPrivate(text)).toEqual(kinds); });

test('the name of the person at this computer may not be anywhere', () => {
  expect(findPrivate('made by Some' + 'One', ['someone'])).toEqual(['name']);
  expect(findPrivate('made by nobody', ['someone'])).toEqual([]);
});

test('designs, plans, notes and settings may not be uploaded', () => {
  for (const file of ['docs/plan.md', '.superpowers/docs/design.md', '.sisters/whale/README.md', '.env', '.env.local', '.claude/settings.json', 'CLAUDE.md', 'site/docs/x.md']) expect(staysHere(file), file).toBe(true);
  for (const file of ['README.md', 'site/index.html', 'content/credits.json', 'build/pages.ts']) expect(staysHere(file), file).toBe(false);
});

test('only the made-up name of this site may be on a commit', () => {
  expect(allowedPerson('animal-stories-site', 'author')).toBe(true);
  expect(allowedPerson('github-actions[bot]', 'author')).toBe(true);
  expect(allowedPerson('GitHub', 'committer')).toBe(true);
  expect(allowedPerson('GitHub', 'author')).toBe(false);
  expect(allowedPerson('Any Other Name', 'author')).toBe(false);
});
