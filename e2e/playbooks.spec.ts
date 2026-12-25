import { test, expect } from '@playwright/test';
import { PLAYBOOKS } from '../src/guides/playbooks';
import { SAMPLE_BOARDS } from '../src/mock/pcbData';
import { resetServer } from './helpers';

// 모든 플레이북 사례의 "데모 열기"가 사례의 첫 화면·모델·결함으로 가는지 확인한다.

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

for (const pb of PLAYBOOKS) {
  for (const ch of pb.chapters) {
    for (const s of ch.scenarios) {
      if (!s.demo) continue;
      const demo = s.demo;
      const route = s.path.find((p) => p.route)?.route ?? '/inspection';
      test(`${s.id} 데모 열기 → ${route} · ${demo.model}`, async ({ page }) => {
        await page.goto('/playbook');
        await page.getByRole('tab', { name: new RegExp(`^${pb.code} · 사례`) }).click();
        const card = page.locator(`article[id="${s.id}"]`);
        await card.getByRole('button', { name: /데모 열기/ }).click();
        await expect(page).toHaveURL((u) => u.pathname === route && u.searchParams.get('model') === demo.model);
        await expect(page.getByText('Application Error')).toHaveCount(0);
        await expect(page.locator('#header-context-chip')).toContainText(demo.model);
        if (demo.defectId && route === '/inspection') {
          const refDes = SAMPLE_BOARDS[demo.model].defects.find((d) => d.id === demo.defectId)!.refDes;
          await expect(page.locator('#defect-review-panel')).toContainText(new RegExp(`Disposition for\\s*${refDes}`));
        }
      });
    }
  }
}
