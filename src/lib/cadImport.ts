import type { PCBComponent } from '../types/aoi';

/** CAD / BOM 창에 처음 들어 있는 예시 Centroid CSV. 회전값은 CAD 실장 각도다(측정된 들림 각이 아니다). */
export const SAMPLE_CENTROID_CSV =
  'RefDes,Package,Value,PosX_mm,PosY_mm,Rotation,Side\n' +
  'U1,QFP-64,STM32F407,48.0,42.0,0,TOP\n' +
  'U2,SOIC-8,TJA1051,112.0,28.0,0,TOP\n' +
  'C34,0402,0.1uF,72.0,38.0,0,TOP\n' +
  'R12,0603,10k,72.0,56.0,90,TOP\n' +
  'D2,SOD-123,PESD2CAN,128.0,38.0,180,TOP';

/** Centroid CSV를 부품 목록으로 바꾼다. 열이 6개보다 적은 줄은 건너뛴다. */
export function parseCentroidCsv(csv: string): PCBComponent[] {
  const lines = csv.trim().split('\n');
  const parts: PCBComponent[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    if (cols.length < 6) continue;
    const refDes = cols[0].trim();
    const pkg = cols[1].trim();
    parts.push({
      id: `IMP_${refDes}`,
      refDes,
      packageType: pkg,
      nominalValue: cols[2].trim(),
      x: parseFloat(cols[3].trim()) || 50,
      y: parseFloat(cols[4].trim()) || 50,
      width: pkg.includes('QFP') ? 14 : pkg.includes('0402') ? 1.6 : 2.5,
      height: pkg.includes('QFP') ? 14 : pkg.includes('0402') ? 0.9 : 1.5,
      rotation: parseFloat(cols[5].trim()) || 0,
    });
  }
  return parts;
}
