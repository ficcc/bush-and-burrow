import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { ANIMALS } from '../../content/load.ts';

/** The published version of a sister site, as `npm run sisters` fetched it. Without it nothing can be checked, so its absence is an error and not a pass. */
export function sister(id: string): { files: string[]; read: (file: string) => string } {
  const folder = `.sisters/${id}`;
  if (!existsSync(`${folder}/.git`)) throw new Error('Run `npm run sisters` first: it fetches the sites that these tests check against.');
  return {
    files: execFileSync('git', ['-C', folder, 'ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean),
    read: (file) => readFileSync(`${folder}/${file}`, 'utf8'),
  };
}
export const IDS = ANIMALS.map((a) => a.id);
