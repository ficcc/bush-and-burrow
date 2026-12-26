/** Gets the public repositories of the sister sites into .sisters/, which is never uploaded. The tests hold our credits and our map of pages against them, and scripts/pictures.ts takes the 3D animals from there.
 * npx tsx scripts/sisters.ts */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { ANIMALS } from '../content/load.ts';

mkdirSync('.sisters', { recursive: true });
for (const { id, repository } of ANIMALS) {
  const folder = `.sisters/${id}`;
  const git = (...args: string[]) => execFileSync('git', args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' }).trim();
  if (existsSync(`${folder}/.git`)) {
    git('-C', folder, 'fetch', '--quiet', '--depth', '1', 'origin', 'main');
    git('-C', folder, 'reset', '--quiet', '--hard', 'FETCH_HEAD');
  } else git('clone', '--quiet', '--depth', '1', '--branch', 'main', repository, folder);
  console.log(id, git('-C', folder, 'log', '-1', '--format=%h %cs'));
}
