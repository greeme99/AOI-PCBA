import { test, expect } from '@playwright/test';
import { boardStatus, defect, judge, open, resetServer, sidebar } from './helpers';

// 시나리오 북 예외(E-01~E-07)·경계(B-03, B-05) 화면 확인. 경계값 판정 규칙 자체는 tests/boundaries.test.ts.

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test('E-01 머리글만 있는 CSV는 가져오지 않고 고칠 곳을 알려 준다', async ({ page }) => {
  await open(page, '/inspection');
  await sidebar(page, 'CAD / BOM Import');
  await page.locator('#import-csv-text').fill('RefDes,Package,Value,PosX_mm,PosY_mm,Rotation,Side\nU1,QFP-64,X,abc,2,0,TOP');
  await page.locator('#import-pcb-csv-btn').click();
  await expect(page.locator('#import-csv-errors')).toContainText('2번째 줄: PosX_mm 값이 숫자가 아닙니다.');
  await expect(page).toHaveURL(/model=ECU-2026-AUTO/);
});

test('E-02 AI 서버에 연결되지 않으면 AI 결과처럼 보이지 않고 안내가 붙는다', async ({ page }) => {
  await open(page, '/inspection');
  await defect(page, 'C34').click();
  await page.locator('#trigger-ai-rca-btn').click();
  await page.locator('#run-ai-diagnosis-btn').click();
  await expect(page.locator('#ai-fallback-notice')).toBeVisible({ timeout: 30_000 });
});

test('E-03 한 PC에서 노즐 #7을 교체하면 다른 PC에서도 경보가 닫힌다', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  await open(a, '/analytics/pdm');
  await open(b, '/analytics/pdm');
  await expect(b.locator('#header-bell')).toHaveAttribute('aria-label', '알림 3건');
  await a.getByRole('button', { name: /노즐 진공 & 마모/ }).click();
  await a.locator('#btn-replace-nozzle-7').click();
  await expect(a.getByTestId('nozzle-card-7')).toHaveAttribute('data-status', 'HEALTHY');
  // 다른 PC는 창으로 돌아오거나 15초마다 서버 상태를 받아 온다
  await b.reload();
  await expect(b.locator('#header-bell')).toHaveAttribute('aria-label', '알림 2건');
  await expect(b.locator('#pdm-sync-status')).toContainText('서버 공유');
  await b.getByRole('button', { name: /노즐 진공 & 마모/ }).click();
  await expect(b.getByTestId('nozzle-card-7')).toHaveAttribute('data-status', 'HEALTHY');
});

test('E-04 서버에 정비 기록이 있으면 다른 브라우저 저장본으로 덮어쓰지 않는다(409)', async ({ request }) => {
  await request.post('/api/pdm/action', { data: { type: 'replace', nozzleId: 7 } });
  const res = await request.post('/api/pdm/restore', { data: {} });
  expect(res.status()).toBe(409);
});

test('E-05 Zone 점검 값이 입력 범위 밖이면 기록 버튼이 잠긴다', async ({ page }) => {
  await open(page, '/analytics/pdm');
  await page.getByRole('button', { name: /리플로우 10-존/ }).click();
  await page.locator('#btn-service-zone-8').click();
  await page.locator('#zone-8-vibrationMmPerSec').fill('60');
  await expect(page.locator('#btn-zone-measure-save-8')).toBeDisabled();
  await expect(page.locator('#zone-measure-form-8')).toContainText('팬 진동 mm/s는 0~50 사이 숫자로 넣어 주세요.');
});

test('E-06 IPC Class는 모델 레시피를 따르고, 헤더에서 바꾸면 판정 패널·성적서·MES 이력이 함께 바뀐다', async ({ page }) => {
  await open(page, '/inspection', 'IOT-5G-COMM');
  await expect(page.locator('#header-ipc-class')).toHaveValue('Class 2 (Dedicated Service)');
  await expect(page.locator('#header-ipc-class option')).toHaveText(['Class 3', 'Class 2', 'Class 1']);
  await open(page, '/inspection', 'ECU-2026-AUTO');
  await expect(page.locator('#header-ipc-class')).toHaveValue('Class 3 (High Reliability / Automotive)');
  await page.locator('#header-ipc-class').selectOption('Class 2 (Dedicated Service)');
  await expect(page.locator('#defect-review-panel')).toContainText('Class 2');
  await sidebar(page, '공정 검사 성적서');
  const cert = page.locator('#quality-certificate-modal-container');
  await expect(cert).toContainText('Class 2 (Dedicated Service)');
  await expect(cert).toContainText('IPC-A-610 Class 2 /');
  await expect(cert).not.toContainText('IPC-A-610 Class 3 /');
});

test('E-07 Reset Demo Data는 판정과 설비 정비를 모두 처음으로 되돌린다', async ({ page }) => {
  await open(page, '/inspection');
  await judge(page, 'D2', 'btn-false-call');
  await open(page, '/analytics/pdm');
  await page.getByRole('button', { name: /노즐 진공 & 마모/ }).click();
  await page.locator('#btn-replace-nozzle-7').click();
  await expect(page.locator('#header-bell')).toHaveAttribute('aria-label', '알림 2건');
  page.once('dialog', (d) => d.accept());
  await page.locator('#header-settings').click();
  await page.locator('#btn-reset-demo').click();
  await expect(page.locator('#header-bell')).toHaveAttribute('aria-label', '알림 3건');
  await open(page, '/inspection');
  await expect(defect(page, 'D2')).toHaveAttribute('data-review-status', 'PENDING');
});

test('B-03 Zone 8 온도 차 +2.0°C·진동 3.0이면 정상, +2.1°C면 재점검 필요', async ({ page }) => {
  await open(page, '/analytics/pdm');
  await page.getByRole('button', { name: /리플로우 10-존/ }).click();
  const fill = async (temp: string, vib: string) => {
    await page.locator('#btn-service-zone-8').click();
    await page.locator('#zone-8-actualTempC').fill(temp);
    await page.locator('#zone-8-vibrationMmPerSec').fill(vib);
    await page.locator('#btn-zone-measure-save-8').click();
  };
  await fill('252.1', '1.2'); // 설정 250°C
  await expect(page.getByTestId('zone-card-8')).toHaveAttribute('data-status', 'DEGRADED');
  await expect(page.locator('#pdm-action-toast')).toHaveAttribute('data-tone', 'warning');
  await fill('252', '3');
  await expect(page.getByTestId('zone-card-8')).toHaveAttribute('data-status', 'OPTIMAL');
  await expect(page.locator('#pdm-action-toast')).toHaveAttribute('data-tone', 'success');
});

test('B-05 노즐 #4(마모 78%)는 세척해도 주의, 교체하면 양호', async ({ page }) => {
  await open(page, '/analytics/pdm');
  await page.getByRole('button', { name: /노즐 진공 & 마모/ }).click();
  await page.locator('#btn-clean-nozzle-4').click();
  await expect(page.getByTestId('nozzle-card-4')).toHaveAttribute('data-status', 'WARNING');
  await page.locator('#btn-replace-nozzle-4').click();
  await expect(page.getByTestId('nozzle-card-4')).toHaveAttribute('data-status', 'HEALTHY');
});

test('B-06 결함 1건만 미판정으로 남아도 보드는 PASS가 아니다', async ({ page }) => {
  await open(page, '/inspection');
  for (const ref of ['U1', 'C34', 'D2', 'R12', 'Q1']) await judge(page, ref, 'btn-false-call');
  await expect(boardStatus(page)).toHaveAttribute('data-status', 'FAIL');
  await judge(page, 'C35', 'btn-false-call');
  await expect(boardStatus(page)).toHaveAttribute('data-status', 'PASS');
});
