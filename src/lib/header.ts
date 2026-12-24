import type { InspectionDefect, PdMAlertItem } from '../types/aoi';

// 헤더 제목은 사이드바 메뉴 이름과 같게 쓴다
const VIEW_TITLES: [string, string][] = [
  ['/inspection', '3D 검사 캔버스'],
  ['/analytics/spc', 'SPC 품질 관리도'],
  ['/recipe', '검사 레시피 편집기'],
  ['/analytics/fleet', 'Central Fleet Control'],
  ['/analytics/anomaly', '3.2 Golden Master Diff'],
  ['/analytics/autotune', '3.3 Auto-Threshold Optimizer'],
  ['/analytics/pdm', '3.4 Predictive Maintenance'],
  ['/analytics/ensemble', '3.6 Multi-Angle Ensemble'],
  ['/playbook', 'Playbook'],
];

export function viewTitle(path: string): string {
  const hit = VIEW_TITLES.find(([p]) => path.startsWith(p));
  return hit ? hit[1] : 'AOI-PCBA';
}

// "SMT Line 1 (Automotive ECU)" → "Line 1"
export function shortLineName(name: string): string {
  const m = name.match(/Line\s*\d+/i);
  return m ? m[0] : name;
}

export interface HeaderNotice {
  id: string;
  severity: 'CRITICAL' | 'WARNING';
  text: string;
  path: string;
}

// 알림 종: 미판정 결함(현재 보드) + 조치가 필요한 설비 경보(INFO 제외)
export function headerNotices(defects: InspectionDefect[], alerts: PdMAlertItem[]): HeaderNotice[] {
  const pending = defects.filter((d) => d.reviewStatus === 'PENDING');
  const notices: HeaderNotice[] = [];
  if (pending.length > 0) {
    notices.push({
      id: 'pending-defects',
      severity: pending.some((d) => d.severity === 'CRITICAL') ? 'CRITICAL' : 'WARNING',
      text: `미판정 결함 ${pending.length}건 (${pending.map((d) => d.refDes).join(', ')})`,
      path: '/inspection',
    });
  }
  for (const a of alerts) {
    if (a.severity === 'INFO') continue;
    notices.push({ id: a.id, severity: a.severity, text: `${a.title} · 남은 수명 ${a.estimatedRULHours}h`, path: '/analytics/pdm' });
  }
  return notices;
}
