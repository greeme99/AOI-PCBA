import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const LINE_OF: Record<string, string> = {
  'ECU-2026-AUTO': 'LINE-01',
  'IOT-5G-COMM': 'LINE-02',
  'PWR-INV-V2': 'LINE-03',
};

/** 서버에 공유된 설비 상태·정비 이력을 처음으로 되돌린다(테스트끼리 영향을 주지 않게) */
export async function resetServer(request: APIRequestContext) {
  const res = await request.post('/api/pdm/action', { data: { type: 'reset' } });
  expect(res.ok()).toBeTruthy();
}

/** 화면을 모델과 함께 연다. 새 브라우저 창이라 데모 데이터는 처음 상태다. */
export async function open(page: Page, path: string, model = 'ECU-2026-AUTO') {
  await page.goto(`${path}?line=${LINE_OF[model] ?? 'LINE-01'}&model=${model}`);
  await expect(page.locator('#sleek-header')).toBeVisible();
}

export const boardStatus = (page: Page) => page.locator('#board-status-badge');
export const defect = (page: Page, refDes: string) => page.getByTestId(`defect-${refDes}`);

/** 결함을 고르고 판정 버튼을 누른다 */
export async function judge(page: Page, refDes: string, button: 'btn-confirm-defect' | 'btn-false-call' | 'btn-rework-assign') {
  await defect(page, refDes).click();
  await page.locator(`#${button}`).click();
}

export async function sidebar(page: Page, name: string) {
  await page.locator('#sleek-sidebar').getByRole('button', { name }).filter({ visible: true }).first().click();
}
