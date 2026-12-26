/** Copies the 3D animals of the sister sites into models/, for the first screen. Run by hand when an animal changes, after `npm run sisters`:
 * npx tsx scripts/models.ts
 * The files stay exactly as they are there. Change an animal in its own repository, never here. */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import { ANIMALS } from '../content/load.ts';

for (const { id } of ANIMALS) {
  const from = `.sisters/${id}`;
  const start = 'site/src/front/model.ts';
  if (!existsSync(`${from}/${start}`)) { console.log(id, 'has no 3D animal, and keeps its picture'); continue; }
  /** The animal, and everything it is made with. */
  const files = new Set<string>();
  const take = (file: string): void => {
    if (files.has(file)) return;
    files.add(file);
    for (const [, needs] of readFileSync(`${from}/${file}`, 'utf8').matchAll(/^(?:import|export) [^;]*?from '(\.[^']+)';/gms)) take(posix.join(posix.dirname(file), needs!));
  };
  take(start);
  rmSync(`models/${id}`, { recursive: true, force: true });
  for (const file of files) { mkdirSync(dirname(`models/${id}/${file}`), { recursive: true }); cpSync(`${from}/${file}`, `models/${id}/${file}`); }
  console.log(id, files.size, 'files');
}
