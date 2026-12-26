import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export type PrivateKind = 'email' | 'local-path' | 'token' | 'name';

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
const ALLOWED_EMAIL = /(@users\.noreply\.github\.com|^noreply@anthropic\.com)$/i;
/** A folder on a computer: on any drive of a Windows computer, or in somebody's home on the others. */
const LOCAL_PATH = /(?<![a-z])[a-z]:[\\/]+[\w.-][\w .-]{2,}|\/(?:home|Users)\/\w+\//i;
const TOKEN = /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|sk-[A-Za-z0-9-]{20,}|AKIA[A-Z0-9]{16})\b|-----BEGIN [A-Z ]*PRIVATE KEY/;

/** What is private in a text. `names` are words that may not be in it, such as the name of the person at this computer. */
export function findPrivate(text: string, names: string[] = []): PrivateKind[] {
  const found: PrivateKind[] = [];
  if ((text.match(EMAIL) ?? []).some((e) => !ALLOWED_EMAIL.test(e))) found.push('email');
  if (LOCAL_PATH.test(text)) found.push('local-path');
  if (TOKEN.test(text)) found.push('token');
  const small = text.toLowerCase();
  if (names.some((name) => small.includes(name.toLowerCase()))) found.push('name');
  return found;
}

/** Designs, plans, notes, copies of the other sites and settings stay on the computer. */
export const staysHere = (file: string): boolean => /(^|\/)(docs|\.superpowers|\.sisters|\.claude|\.env[^/]*|CLAUDE\.md)(\/|$)/i.test(file);

export function allowedPerson(name: string, role: 'author' | 'committer'): boolean {
  return name === 'animal-stories-site' || name === 'github-actions[bot]' || (role === 'committer' && name === 'GitHub');
}

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });

/** Every version of every file in the history, with its name. */
function versions(): { at: string; file: string; text: string }[] {
  const listed = git('rev-list', '--objects', '--all').split('\n').map((line) => /^(\w+) (.+)$/.exec(line)).filter((m) => m !== null).map(([, id, file]) => ({ id: id!, file: file! }));
  const all = execFileSync('git', ['cat-file', '--batch'], { input: listed.map(({ id }) => `${id}\n`).join(''), maxBuffer: 1 << 30 });
  let from = 0;
  return listed.flatMap(({ id, file }) => {
    const end = all.indexOf('\n', from);
    const [, type, size] = all.toString('utf8', from, end).split(' ');
    const text = all.toString('utf8', end + 1, end + 1 + Number(size));
    from = end + 2 + Number(size);
    // Folders are listed too. Their files come by themselves.
    return type === 'blob' ? [{ at: id.slice(0, 7), file, text }] : [];
  });
}

/** Prints where a problem is and what kind, never the text itself: logs on public repositories are public. */
function main(): void {
  const problems: string[] = [];
  // GitHub's own machines have names too, and those are no secret.
  const names = process.env.CI ? [] : [userInfo().username].filter((name) => name.length > 3);
  const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter((f) => f && existsSync(f));
  for (const file of files) {
    if (staysHere(file)) problems.push(`${file}: stays on this computer`);
    for (const kind of findPrivate(readFileSync(file, 'utf8'), names)) problems.push(`${file}: ${kind}`);
  }
  const old = versions();
  for (const { at, file, text } of old) {
    if (staysHere(file)) problems.push(`${file} in the history: stays on this computer`);
    for (const kind of findPrivate(text, names)) problems.push(`${file} in the history (${at}): ${kind}`);
  }
  const commits = git('log', '--all', '--format=%H%x1f%an%x1f%ae%x1f%cn%x1f%ce%x1f%B%x1e').split('\x1e').map((c) => c.trim()).filter(Boolean);
  for (const commit of commits) {
    const [hash = '', author = '', authorEmail = '', committer = '', committerEmail = '', message = ''] = commit.split('\x1f');
    const at = `commit ${hash.slice(0, 7)}`;
    if (!allowedPerson(author, 'author')) problems.push(`${at}: author name`);
    if (!allowedPerson(committer, 'committer')) problems.push(`${at}: committer name`);
    for (const kind of findPrivate(`${authorEmail}\n${committerEmail}\n${message}`, names)) problems.push(`${at}: ${kind}`);
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(`nothing private found in ${files.length} files, ${old.length} older versions and ${commits.length} commits`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
