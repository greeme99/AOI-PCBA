import { defineConfig, devices } from '@playwright/test';

// BASE_URL이 있으면 그 주소(배포된 Render)를 검사하고, 없으면 빌드한 서버를 띄워 검사한다.
const baseURL = process.env.BASE_URL || 'http://127.0.0.1:3100';

export default defineConfig({
  testDir: './e2e',
  // 설비 정비 상태는 서버 한 곳에 공유되므로 테스트를 한 줄로 돌린다
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'node dist/server.cjs',
        url: `${baseURL}/api/health`,
        env: { NODE_ENV: 'production', PORT: '3100' },
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
