import type { InspectionRecipe, PCBComponent } from '../types/aoi';

export type SigmaBand = '3_SIGMA' | '6_SIGMA';

/** 오토티칭이 만드는 레시피. 미리보기와 배포가 같은 값을 쓴다(이전에는 미리보기 툼스톤 12.0°가 고정 글자였다). */
export function buildAutoTeachRecipe(modelName: string, sigma: SigmaBand): InspectionRecipe {
  return {
    id: 'RECIPE-AUTO-' + modelName,
    modelName,
    version: 'v2.4-AUTOTEACH',
    ipcClass: 'Class 3 (High Reliability / Automotive)',
    lightingPreset: { topCoaxial: 85, highRed: 75, midGreen: 60, lowBlue: 50 },
    algorithms: {
      solderBridgeThreshold: sigma === '6_SIGMA' ? 88 : 80,
      missingPartContrast: 65,
      tombstoneMaxAngleDeg: 5,
      polarityMatchConfidence: 94,
      placementToleranceMm: 0.08,
      solderHeightMinUm: 70,
      solderHeightMaxUm: 210,
      coplanarityMaxUm: 45,
    },
  };
}

export interface RecipeChange {
  label: string;
  from: string;
  to: string;
  /** true면 기준이 느슨해진다(검출이 줄 수 있다) */
  looser: boolean;
}

/** 지금 레시피와 오토티칭 레시피의 다른 값. 배포 전에 보여 주고 확인을 받는다. */
export function recipeChanges(current: InspectionRecipe | undefined, next: InspectionRecipe): RecipeChange[] {
  if (!current) return [];
  const a = current.algorithms;
  const b = next.algorithms;
  const rows: RecipeChange[] = [];
  const push = (label: string, from: number, to: number, unit: string, looserWhen: 'up' | 'down') => {
    if (from === to) return;
    rows.push({ label, from: `${from}${unit}`, to: `${to}${unit}`, looser: looserWhen === 'up' ? to > from : to < from });
  };
  push('솔더 브리지 임계값', a.solderBridgeThreshold, b.solderBridgeThreshold, '%', 'down');
  push('부품 누락 대비 감도', a.missingPartContrast, b.missingPartContrast, '%', 'down');
  push('툼스톤 최대 각', a.tombstoneMaxAngleDeg, b.tombstoneMaxAngleDeg, '°', 'up');
  push('극성 일치 신뢰도', a.polarityMatchConfidence, b.polarityMatchConfidence, '%', 'down');
  push('위치 허용 오차', a.placementToleranceMm, b.placementToleranceMm, ' mm', 'up');
  push('솔더 높이 하한', a.solderHeightMinUm, b.solderHeightMinUm, ' µm', 'down');
  push('솔더 높이 상한', a.solderHeightMaxUm, b.solderHeightMaxUm, ' µm', 'up');
  push('리드 동일평면도', a.coplanarityMaxUm, b.coplanarityMaxUm, ' µm', 'up');
  return rows;
}

/** CAD에서 뽑은 부품을 패키지 종류로 센다(이전에는 'ICs 4 | Passives 38 | Connectors 6' 고정 글자였다). */
export function packageBreakdown(components: Pick<PCBComponent, 'refDes'>[]): { ics: number; passives: number; others: number } {
  let ics = 0;
  let passives = 0;
  let others = 0;
  for (const c of components) {
    const prefix = c.refDes.replace(/[0-9].*$/, '').toUpperCase();
    if (prefix === 'U' || prefix === 'IC') ics++;
    else if (['R', 'C', 'L'].includes(prefix)) passives++;
    else others++;
  }
  return { ics, passives, others };
}
