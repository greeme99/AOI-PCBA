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

const REQUIRED_COLUMNS = ['RefDes', 'Package', 'Value', 'PosX_mm', 'PosY_mm', 'Rotation'];

/**
 * 가져오기 전에 CSV를 검사한다(예전에는 머리글이 없거나 값이 깨진 CSV도 부품 0개 보드로 "Loaded" 처리했고,
 * 숫자가 아닌 좌표는 조용히 50 mm로 바꿨다). 문제가 있으면 errors에 줄 번호와 함께 남기고 가져오지 않는다.
 */
export function checkCentroidCsv(csv: string): { parts: PCBComponent[]; errors: string[] } {
  const lines = csv.trim().split('\n').map((l) => l.replace(/\r$/, ''));
  if (!csv.trim()) return { parts: [], errors: ['CSV가 비어 있습니다.'] };
  const header = lines[0].split(',').map((c) => c.trim().toLowerCase());
  const missing = REQUIRED_COLUMNS.filter((c, i) => header[i] !== c.toLowerCase());
  if (missing.length) return { parts: [], errors: [`첫 줄 머리글이 ${REQUIRED_COLUMNS.join(', ')} 순서여야 합니다.`] };
  const errors: string[] = [];
  const seen = new Set<string>();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const cols = line.split(',').map((c) => c.trim());
    const n = i + 1;
    if (cols.length < 6) {
      errors.push(`${n}번째 줄: 열이 ${cols.length}개뿐입니다(6개 이상 필요).`);
      continue;
    }
    if (!cols[0]) errors.push(`${n}번째 줄: RefDes가 비어 있습니다.`);
    else if (seen.has(cols[0])) errors.push(`${n}번째 줄: RefDes ${cols[0]}가 두 번 나옵니다.`);
    seen.add(cols[0]);
    const bad = (['PosX_mm', 'PosY_mm', 'Rotation'] as const).filter((_, k) => !Number.isFinite(Number(cols[3 + k])) || cols[3 + k] === '');
    if (bad.length) errors.push(`${n}번째 줄: ${bad.join(', ')} 값이 숫자가 아닙니다.`);
  }
  if (errors.length) return { parts: [], errors };
  const parts = parseCentroidCsv(lines.join('\n'));
  return parts.length ? { parts, errors: [] } : { parts: [], errors: ['부품 줄이 없습니다. 머리글 아래에 부품을 한 줄에 하나씩 넣으세요.'] };
}
