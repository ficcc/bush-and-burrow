import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parse } from 'yaml';

interface Step { uses?: string; run?: string; with?: Record<string, unknown> }
interface Job { needs?: string[]; if?: string; permissions?: Record<string, string>; environment?: { name: string }; steps: Step[] }
interface Workflow { on: Record<string, unknown>; concurrency: unknown; permissions: Record<string, string>; jobs: Record<string, Job> }

const FOLDER = '.github/workflows';
const text = readFileSync(`${FOLDER}/site.yml`, 'utf8');
const site = parse(text) as Workflow;
const steps = (job: string) => site.jobs[job]!.steps.map((s) => s.run ?? s.uses!.replace(/@.*/, ''));

test('there is one workflow, for proposed changes, for main, and by hand', () => {
  expect(readdirSync(FOLDER)).toEqual(['site.yml']);
  expect(site.on).toEqual({ pull_request: null, push: { branches: ['main'] }, workflow_dispatch: null });
  expect(Object.keys(site.jobs)).toEqual(['checks', 'browser', 'deploy']);
});

test('every action is pinned, no secrets are used, and text from outside never becomes part of a command', () => {
  const pins = [...text.matchAll(/uses:\s*\S+@(\S+)/g)].map(([, pin]) => pin);
  expect(pins.length).toBeGreaterThan(5);
  for (const pin of pins) expect(pin).toMatch(/^[0-9a-f]{40}$/);
  expect(text).not.toContain('secrets.');
  for (const { run } of Object.values(site.jobs).flatMap((j) => j.steps)) expect(run ?? '').not.toContain('${{');
});

test('it goes live only from main, after every check and every browser test, and never from a proposed change', () => {
  const { needs, environment, ...job } = site.jobs.deploy!;
  expect(needs).toEqual(['checks', 'browser']);
  expect(job.if).toBe("github.ref == 'refs/heads/main' && github.event_name != 'pull_request'");
  expect(environment!.name).toBe('github-pages');
  expect(steps('deploy')).toEqual(['actions/checkout', 'actions/setup-node', 'npm ci', 'npm run build', 'actions/upload-pages-artifact', 'actions/deploy-pages']);
  // Only what was built goes to the web.
  expect(job.steps[4]!.with).toMatchObject({ path: 'dist' });
  expect(site.concurrency).toEqual({ group: 'site-${{ github.ref }}', 'cancel-in-progress': true });
});

test('only the last step to the web may write', () => {
  expect(site.permissions).toEqual({ contents: 'read' });
  expect(site.jobs.deploy!.permissions).toEqual({ contents: 'read', pages: 'write', 'id-token': 'write' });
  for (const job of ['checks', 'browser']) expect(site.jobs[job]!.permissions).toBeUndefined();
});

test('the thanks are checked against the published sites, the whole history is looked through, and a failed step stops everything', () => {
  const all = steps('checks');
  expect(all.slice(2)).toEqual(['npm ci', 'npm run typecheck', 'npm run sisters', 'npm test', 'npm run check:private']);
  expect(site.jobs.checks!.steps[0]!.with).toEqual({ 'fetch-depth': 0 });
  expect(steps('browser')).toContain('npm run e2e');
  expect(text).not.toMatch(/continue-on-error|always\(\)/);
});
