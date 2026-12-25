import { test, expect } from '@playwright/test';
import { boardStatus, defect, judge, open, resetServer, sidebar } from './helpers';

// 시나리오 북 T-01~T-18(정상 흐름). docs/E2E_시나리오북.md 2절과 같은 번호를 쓴다.

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test('T-01 IOT-5G-COMM 보드를 열면 결함 2건(C02 누락, U1 리드 들뜸)이 보인다', async ({ page }) => {
  await open(page, '/inspection', 'IOT-5G-COMM');
  await expect(defect(page, 'C02')).toBeVisible();
  await expect(defect(page, 'U1')).toBeVisible();
  await expect(page.locator('[data-testid^="defect-"]')).toHaveCount(2);
});

test('T-02 D2 극성 반전을 실불량으로 확정하면 보드는 FAIL, 학습 DB에 등록된다', async ({ page }) => {
  await open(page, '/inspection');
  await judge(page, 'D2', 'btn-confirm-defect');
  await expect(defect(page, 'D2')).toHaveAttribute('data-review-status', 'CONFIRMED_DEFECT');
  await expect(boardStatus(page)).toHaveAttribute('data-status', 'FAIL');
  await expect(page.locator('#learning-sync-toast')).toContainText('AI 학습 DB에 등록');
});

test('T-03 C02 리워크 지시 + U1 가성 처리 → 보드는 PASS가 아니라 REWORK PENDING', async ({ page }) => {
  await open(page, '/inspection', 'IOT-5G-COMM');
  await judge(page, 'C02', 'btn-rework-assign');
  await expect(boardStatus(page)).toHaveAttribute('data-status', 'FAIL'); // U1이 아직 미판정
  await judge(page, 'U1', 'btn-false-call');
  await expect(boardStatus(page)).toHaveAttribute('data-status', 'WARNING');
  await expect(boardStatus(page)).toHaveText('REWORK PENDING');
});

test('T-04 리워크 스테이션: 재검사 PASS 전에는 출하(Release) 버튼이 잠겨 있다', async ({ page }) => {
  await open(page, '/inspection');
  await defect(page, 'U1').click();
  await page.locator('#btn-open-rework-station').click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next Step' }).click();
  await expect(page.getByRole('button', { name: 'Complete Rework & Release PCBA' })).toBeDisabled();
});

test('T-05 C34 툼스톤 8D: AI 연결이 없으면 이 보드 결함으로 만든 예시 보고서와 안내가 나온다', async ({ page }) => {
  await open(page, '/inspection');
  await defect(page, 'C34').click();
  await sidebar(page, '8D Quality Report');
  await page.locator('#start-generate-8d-btn').click();
  await expect(page.locator('#report8d-fallback-notice')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('C34').first()).toBeVisible();
});

test('T-06 Pass Minor는 MINOR(C35)만 가성 처리하고 CRITICAL·MAJOR는 그대로 둔다', async ({ page }) => {
  await open(page, '/inspection');
  await page.getByRole('button', { name: /Pass Minor/ }).click();
  await expect(defect(page, 'C35')).toHaveAttribute('data-review-status', 'FALSE_CALL');
  for (const ref of ['U1', 'C34', 'D2', 'R12', 'Q1']) {
    await expect(defect(page, ref)).toHaveAttribute('data-review-status', 'PENDING');
  }
  await expect(boardStatus(page)).toHaveAttribute('data-status', 'FAIL');
});

test('T-07 모든 결함을 가성 처리하면 보드는 PASS', async ({ page }) => {
  await open(page, '/inspection');
  for (const ref of ['U1', 'C34', 'D2', 'R12', 'Q1', 'C35']) await judge(page, ref, 'btn-false-call');
  await expect(boardStatus(page)).toHaveAttribute('data-status', 'PASS');
  await expect(boardStatus(page)).toHaveText('BOARD PASS');
});

test('T-08 나머지를 모두 가성 처리해도 한 건을 폐기(Scrap)하면 보드는 FAIL', async ({ page }) => {
  await open(page, '/inspection');
  for (const ref of ['U1', 'C34', 'R12', 'Q1', 'C35']) await judge(page, ref, 'btn-false-call');
  page.once('dialog', (d) => d.accept());
  await defect(page, 'D2').click();
  await page.locator('#btn-scrap').click();
  await expect(defect(page, 'D2')).toHaveAttribute('data-review-status', 'SCRAPPED');
  await expect(boardStatus(page)).toHaveAttribute('data-status', 'FAIL');
});

test('T-09 레시피 저장은 새로고침 뒤에도 남는다', async ({ page }) => {
  await open(page, '/recipe');
  await page.locator('#recipe-ipc-class').selectOption('Class 2 (Dedicated Service)');
  await page.locator('#save-recipe-btn').click();
  await expect(page.locator('#header-ipc-class')).toHaveValue('Class 2 (Dedicated Service)');
  await page.reload();
  await expect(page.locator('#recipe-ipc-class')).toHaveValue('Class 2 (Dedicated Service)');
});

test('T-10 SPC Cpk는 다시 열어도 같은 값', async ({ page }) => {
  await open(page, '/analytics/spc');
  const first = await page.locator('#spc-cpk-value').innerText();
  expect(first).toMatch(/^\d+\.\d{2}$/);
  await page.reload();
  await expect(page.locator('#spc-cpk-value')).toHaveText(first);
});

test('T-11 Auto-Tune 추천값을 적용하면 레시피 버전이 AI-Optimized로 바뀐다', async ({ page }) => {
  await open(page, '/analytics/autotune');
  await page.getByRole('button', { name: '최적화 파라미터 레시피 즉시 적용' }).click();
  await expect(page.getByText(/AI-Optimized\]에 성공적으로 반영/)).toBeVisible();
  await open(page, '/recipe');
  await expect(page.locator('#recipe-editor')).toContainText('Rev 3.4.1-AI-Optimized');
});

test('T-12 Anomaly 골든 마스터 차분 화면이 열린다', async ({ page }) => {
  await open(page, '/analytics/anomaly');
  await expect(page.locator('#golden-master-diff-engine')).toBeVisible();
});

test('T-13 PdM: 노즐 #7은 교체 요망, 설비 건전도 78.3%', async ({ page }) => {
  await open(page, '/analytics/pdm');
  await expect(page.locator('#pdm-health-index')).toContainText('78.3%');
  await page.getByRole('button', { name: /노즐 진공 & 마모/ }).click();
  await expect(page.getByTestId('nozzle-card-7')).toHaveAttribute('data-status', 'REPLACE_REQUIRED');
  await expect(page.getByTestId('nozzle-card-7')).toContainText('교체 요망');
});

test('T-14 Fleet: 라인 4개가 보인다', async ({ page }) => {
  await open(page, '/analytics/fleet');
  const fleet = page.locator('#central-fleet-dashboard');
  for (const n of [1, 2, 3, 4]) await expect(fleet.getByText(`SMT Line ${n}`).first()).toBeVisible();
});

test('T-15 앙상블 1-Click 보정 뒤 포괄률이 99.85%에서 99.94%로 오른다', async ({ page }) => {
  await open(page, '/analytics/ensemble');
  const view = page.locator('#multi-angle-ensemble-view');
  await expect(view).toContainText('99.85%');
  await page.locator('#btn-run-auto-ensemble-calib').click();
  await expect(view).toContainText('99.94%', { timeout: 15_000 });
});

test('T-16 CAD 예시 CSV를 가져오면 새 보드가 열리고 검사 전(NOT INSPECTED)이다', async ({ page }) => {
  await open(page, '/inspection');
  await sidebar(page, 'CAD / BOM Import');
  await page.locator('#import-pcb-csv-btn').click();
  await expect(page).toHaveURL(/model=Custom-Imported-PCB/);
  await expect(boardStatus(page)).toHaveAttribute('data-status', 'INSPECTING');
});

test('T-17 판정 전 ECU 보드의 성적서는 REJECTED, 모두 처리하면 PASSED', async ({ page }) => {
  await open(page, '/inspection');
  await sidebar(page, '공정 검사 성적서');
  const cert = page.locator('#quality-certificate-modal-container');
  await expect(cert).toContainText('REJECTED');
  await page.keyboard.press('Escape');
  await page.locator('#quality-certificate-modal-overlay').click({ position: { x: 5, y: 5 } }).catch(() => {});
  for (const ref of ['U1', 'C34', 'D2', 'R12', 'Q1', 'C35']) await judge(page, ref, 'btn-false-call');
  await sidebar(page, '공정 검사 성적서');
  await expect(cert).toContainText('PASSED & CERTIFIED');
});

test('T-18 판정한 결함이 결함 학습 DB 목록에 나온다', async ({ page }) => {
  await open(page, '/inspection');
  await judge(page, 'D2', 'btn-confirm-defect');
  await expect(page.locator('#learning-sync-toast')).toBeVisible();
  await sidebar(page, 'Defect Learning DB');
  await expect(page.locator('#defect-learning-db-modal')).toContainText('D2');
});
