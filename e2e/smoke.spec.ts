import { test, expect } from '@playwright/test';

// @smoke: 배포된 사이트를 읽기만 하는 확인(공유 설비 상태를 바꾸지 않는다).
// BASE_URL=https://aoi-pcba-intelligence.onrender.com npx playwright test --grep @smoke

test('S-01 서버가 살아 있고 새 커밋이 올라왔다 @smoke', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  expect(body.status).toBe('ok');
  if (process.env.EXPECT_COMMIT) expect(body.commit).toBe(process.env.EXPECT_COMMIT);
});

test('S-02 3D 검사 캔버스가 열리고 결함 목록이 보인다 @smoke', async ({ page }) => {
  await page.goto('/inspection?line=LINE-01&model=ECU-2026-AUTO');
  await expect(page.locator('#sleek-header')).toBeVisible();
  await expect(page.locator('#pcb-canvas-container')).toBeVisible();
  await expect(page.getByTestId('defect-U1')).toBeVisible();
});

test('S-03 Playbook 화면에 플레이북 탭과 사례가 보인다 @smoke', async ({ page }) => {
  await page.goto('/playbook');
  await expect(page.getByRole('tab', { name: /^Playbook-01 · 사례/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /데모 열기/ }).first()).toBeVisible();
});

test('S-04 3.4 PdM이 서버 공유 상태로 열린다 @smoke', async ({ page }) => {
  await page.goto('/analytics/pdm?line=LINE-01&model=ECU-2026-AUTO');
  await expect(page.locator('#pdm-health-index')).toContainText('%');
  await expect(page.locator('#pdm-sync-status')).toContainText('서버 공유', { timeout: 20_000 });
});

test('S-05 화면마다 오류 없이 열린다 @smoke', async ({ page }) => {
  for (const path of ['/analytics/spc', '/analytics/fleet', '/analytics/anomaly', '/analytics/autotune', '/analytics/ensemble', '/recipe']) {
    await page.goto(`${path}?line=LINE-01&model=ECU-2026-AUTO`);
    await expect(page.locator('#sleek-header')).toBeVisible();
    await expect(page.getByText('Application Error')).toHaveCount(0);
  }
});
