import { test, expect } from '@playwright/test';
import { defect, judge, open, resetServer, sidebar } from './helpers';

// Playbook-05 사례의 수치가 화면에 그대로 나오는지 확인한다(계산은 tests/playbooks.test.ts).

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

const openDemo = async (page: import('@playwright/test').Page, id: string) => {
  await page.goto('/playbook');
  await page.getByRole('tab', { name: /^Playbook-05 · 사례/ }).click();
  await page.locator(`article[id="${id}"]`).getByRole('button', { name: /데모 열기/ }).click();
};

test('PB5-01 Class 3 → 2: IPC Min 65 → 45 µm, Q1 레시피 기준 75 µm 그대로, 성적서 Class 2', async ({ page }) => {
  await openDemo(page, 'PB5-01');
  await expect(page.locator('#header-ipc-class')).toHaveValue(/^Class 3/);
  await expect(defect(page, 'Q1')).toContainText('Min Solder Height: 75um (레시피)');
  const panel = page.locator('#defect-review-panel');
  await panel.getByRole('button', { name: '3D Profiler' }).click();
  await expect(panel).toContainText('IPC Min (65µm)');
  await page.locator('#header-ipc-class').selectOption('Class 2 (Dedicated Service)');
  await expect(panel).toContainText('IPC Min (45µm)');
  await panel.getByRole('button', { name: 'Triage' }).click();
  await expect(defect(page, 'Q1')).toContainText('Min Solder Height: 75um (레시피)');
  await sidebar(page, '공정 검사 성적서');
  await expect(page.locator('#quality-certificate-modal-container')).toContainText('IPC-A-610 Class 2 /');
});

test('PB5-02~04 Auto-Tune 적용 뒤 Q1 기준 68 µm, C34 기준 6.0°, 둘 다 불량 그대로', async ({ page }) => {
  await openDemo(page, 'PB5-02');
  await expect(page).toHaveURL(/\/analytics\/autotune/);
  await page.getByRole('button', { name: '최적화 파라미터 레시피 즉시 적용' }).click();
  await expect(page.getByText(/Rev 3\.4\.1-AI-Optimized\]에 성공적으로 반영/)).toBeVisible();
  await open(page, '/inspection');
  await expect(defect(page, 'Q1')).toContainText('Min Solder Height: 68um (레시피)');
  await expect(defect(page, 'Q1')).toContainText('42');
  await expect(defect(page, 'C34')).toContainText('Max Lift Angle: 6.0 deg (레시피)');
  await expect(defect(page, 'C34')).toContainText('들림 각 38.4°');
  await expect(defect(page, 'Q1')).toHaveAttribute('data-review-status', 'PENDING');
  await open(page, '/recipe');
  await expect(page.locator('#recipe-editor')).toContainText('Rev 3.4.1-AI-Optimized');
});

test('PB5-05 SPC Cpk: X-Shift 0.84, 솔더 높이 1.03, 회전 1.58', async ({ page }) => {
  await openDemo(page, 'PB5-05');
  await expect(page).toHaveURL(/\/analytics\/spc/);
  const spc = page.locator('#spc-analytics-dashboard');
  await spc.getByRole('button', { name: 'X-Shift (mm)' }).click();
  await expect(page.locator('#spc-cpk-value')).toHaveText('0.84');
  await spc.getByRole('button', { name: '3D Solder (um)' }).click();
  await expect(page.locator('#spc-cpk-value')).toHaveText('1.03');
  await spc.getByRole('button', { name: 'Theta (deg)' }).click();
  await expect(page.locator('#spc-cpk-value')).toHaveText('1.58');
});

test('PB5-07 성적서: REJECTED → CONDITIONAL PASS → PASSED & CERTIFIED', async ({ page }) => {
  await openDemo(page, 'PB5-07');
  const cert = page.locator('#quality-certificate-modal-container');
  const check = async (stamp: string) => {
    await sidebar(page, '공정 검사 성적서');
    await expect(cert).toContainText(stamp);
    await cert.getByRole('button', { name: '닫기', exact: true }).click();
  };
  await check('REJECTED');
  await judge(page, 'U1', 'btn-rework-assign');
  for (const ref of ['C34', 'D2', 'R12', 'Q1', 'C35']) await judge(page, ref, 'btn-false-call');
  await check('CONDITIONAL PASS');
  await judge(page, 'U1', 'btn-false-call');
  await check('PASSED & CERTIFIED');
});

test('PB5-08 성적서 Cpk 0.84 = SPC X-Shift Cpk', async ({ page }) => {
  await openDemo(page, 'PB5-08');
  await sidebar(page, '공정 검사 성적서');
  await expect(page.locator('#quality-certificate-modal-container')).toContainText('0.84');
  await expect(page.locator('#quality-certificate-modal-container')).toContainText('98.65');
});
