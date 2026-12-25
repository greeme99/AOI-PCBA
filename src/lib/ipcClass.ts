import type { IPCClass, InspectionRecipe } from '../types/aoi';

export const DEFAULT_IPC_CLASS: IPCClass = 'Class 3 (High Reliability / Automotive)';

/** 'Class 2 (Dedicated Service)' → 'Class 2' */
export function classLabel(cls: string): string {
  return cls.split(' (')[0];
}

/**
 * 판정 기준 Class는 지금 모델 레시피의 값이다(예전에는 헤더 선택값이 모델과 따로 놀아,
 * Class 2 레시피인 IOT 보드에서도 판정 패널·성적서가 Class 3으로 나왔다).
 * 레시피가 없는 보드(가져온 보드 등)는 Class 3으로 본다.
 */
export function classOf(recipes: Record<string, Pick<InspectionRecipe, 'ipcClass'>>, modelKey: string): IPCClass {
  return recipes[modelKey]?.ipcClass ?? DEFAULT_IPC_CLASS;
}

/** 3D Profiler의 IPC 최소 필렛 높이 참고선(µm). 판정은 레시피 솔더 최소 높이로 한다. */
export function ipcMinFilletUm(cls: string): number {
  return cls.includes('Class 3') ? 65 : 45;
}
