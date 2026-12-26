import { defineConfig } from '@playwright/test';

const SPEED = '**/speed.spec.ts';
const github = Boolean(process.env.GITHUB_ACTIONS);

const computer = { viewport: { width: 1280, height: 800 } };
const phone = { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // Leaves room for whatever else the computer is doing.
  workers: github ? 2 : 3,
  timeout: github ? 60_000 : 20_000,
  reporter: [[github ? 'list' : 'dot']],
  use: {
    baseURL: 'http://localhost:4213', timezoneId: 'Australia/Sydney', locale: 'en-AU',
    // GitHub's machines have no graphics card.
    launchOptions: { args: github ? ['--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] },
  },
  // Builds the site into a folder of its own, and serves it.
  webServer: {
    command: 'npm run build -- --outDir ../dist-e2e && npx vite preview --config site/vite.config.ts --outDir ../dist-e2e --port 4213 --strictPort',
    url: 'http://localhost:4213', reuseExistingServer: false, timeout: 60_000,
  },
  projects: [
    { name: 'computer', testIgnore: SPEED, use: computer },
    { name: 'phone', testIgnore: SPEED, use: phone },
    // Timed alone, once everything else has finished.
    { name: 'speed', testMatch: SPEED, dependencies: ['computer', 'phone'], workers: 1, use: { ...phone, deviceScaleFactor: 2 } },
  ],
});
