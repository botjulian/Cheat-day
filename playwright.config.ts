import { defineConfig } from '@playwright/test';

// 用电脑上已有的 Edge，不另外下载浏览器。
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 20_000,
  expect: { timeout: 4_000 },
  fullyParallel: true,
  workers: 4,
  use: { actionTimeout: 4_000, baseURL: 'http://127.0.0.1:4179', channel: 'msedge', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, locale: 'zh-CN' },
  webServer: { command: 'npx vite preview --port 4179 --strictPort --host 127.0.0.1', port: 4179, reuseExistingServer: false },
});
