// 플레이북: 사례 하나 = 현장 질문 하나. 결과 수치(figures)는 데모 보드·SPC·오토튠 데이터로 계산한 값이며
// tests/playbooks.test.ts가 같은 데이터로 다시 계산해 본문과 같은지 검사한다.
// 화면 구조는 easyDOE 플레이북(탭 → 사례 바로가기 → 사례 카드)을 따른다.
import type { ModalName } from '../stores/useModalStore';

/** 화면 경로 한 칸. route는 페이지 이동, modal은 창 열기 */
export interface PlaybookPathItem {
  label: string;
  route?: string;
  modal?: ModalName;
}

/** 데모 열기: 이 보드를 처음 상태로 되돌리고 이 결함을 선택한다 */
export interface PlaybookDemo {
  model: string;
  defectId?: string;
  label: string;
  note: string;
}

export interface PlaybookScenario {
  id: string;
  question: string;
  /** 지금 기능으로 끝까지 할 수 있으면 full, 일부만 되면 partial */
  coverage: 'full' | 'partial';
  coverageNote?: string;
  demo?: PlaybookDemo;
  path: PlaybookPathItem[];
  setup: string;
  steps: string[];
  figures: Record<string, string>;
  result: string;
  meaning: string;
  decision: string;
  tips: string[];
}

export interface PlaybookChapter {
  id: string;
  title: string;
  intro: string;
  scenarios: PlaybookScenario[];
}

export interface Playbook {
  id: string;
  code: string;
  title: string;
  summary: string;
  audience: string;
  chapters: PlaybookChapter[];
}

const ECU = 'ECU-2026-AUTO';
const ECU_DEMO = (defectId: string, label: string): PlaybookDemo => ({
  model: ECU,
  defectId,
  label,
  note: 'ECU-2026-AUTO · SMT Line 1 · 결함 6건',
});

export const PLAYBOOKS: Playbook[] = [
  {
    id: 'playbook-01',
    code: 'Playbook-01',
    title: 'SMT 라인 AOI 판정·개선 현장 적용',
    summary:
      '판정과 처치, 원인 찾기, 기준과 출하까지 SMT 라인 AOI 현장에서 자주 만나는 여덟 상황을 데모 보드로 끝까지 따라 합니다.',
    audience: 'AOI 판정 작업자, SMT 공정·품질 엔지니어, 출하 승인 담당자',
    chapters: [
      {
        id: 'pb1-ch1',
        title: '1장. 판정과 처치 (Disposition)',
        intro: '검출된 결함을 실불량·가성불량·리워크·폐기로 나누고, 처치 후 다시 확인하는 기본 흐름입니다.',
        scenarios: [
          {
            id: 'PB1-01',
            question: 'TVS 다이오드가 뒤집혀 실장됐다. 리워크인가 폐기인가?',
            coverage: 'full',
            demo: ECU_DEMO('DEF-003', 'D2 극성 반전'),
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'Triage · Rework', route: '/inspection' },
              { label: '리워크 스테이션', modal: 'rework-station' },
            ],
            setup: '데모를 열면 ECU 보드의 D2(TVS 다이오드)가 선택됩니다. 캐소드 띠가 Pin 2가 아닌 Pin 1에서 검출된 결함입니다.',
            steps: [
              '결함 카드에서 Measured 값(회전 각)과 IPC Standard(0°)를 확인합니다.',
              'Rework를 누른 뒤 Launch IPC-7711 Soldering Rework Bench로 리워크 스테이션을 엽니다.',
              'SOP 4단계에서 Execute 3D AOI Optical Re-Inspection을 누르기 전에는 Release 버튼이 잠겨 있는지 봅니다.',
              '재검사 PASS 후 Complete Rework & Release PCBA를 누르고 결함 배지가 REWORK DONE으로 바뀌는지 봅니다.',
            ],
            figures: { measured: '회전 180°', spec: 'Polarity Orientation: 0 deg' },
            result: '측정값은 회전 180°, 규격은 0°입니다. 재검사 PASS 전에는 Release 버튼이 잠기고, 재검사 후 결함이 REWORK DONE · 수리 완료로 바뀝니다.',
            meaning: '극성 반전은 부품이 손상되지 않았다면 떼어 다시 붙이면 되는 결함입니다. 재검사로 확인한 뒤에만 출하 흐름에 다시 들어갑니다.',
            decision: '부품 손상이 없으면 리워크합니다. 같은 피더 슬롯(마운터 2번 스테이션 14번)의 테이프 방향을 먼저 확인해 재발을 막습니다.',
            tips: [
              '극성 반전이 한 보드에서 나오면 같은 릴의 다른 보드도 의심합니다.',
              '리워크 후에도 다른 미판정 결함이 남아 있으면 보드는 FAIL입니다.',
            ],
          },
          {
            id: 'PB1-02',
            question: '작은 솔더볼 하나 때문에 판정이 밀린다. 일괄로 넘겨도 되나?',
            coverage: 'full',
            demo: ECU_DEMO('DEF-006', 'C35 솔더볼 (MINOR)'),
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'Triage · Pass Minor (False Call)', route: '/inspection' },
            ],
            setup: 'ECU 보드에는 CRITICAL 3건, MAJOR 2건, MINOR 1건(C35 솔더볼)이 있습니다.',
            steps: [
              'C35 카드에서 솔더볼 지름(80 µm)과 규격(Max Solder Ball 0.13mm)을 비교합니다.',
              '판정 목록 위 Pass Minor (False Call)를 누릅니다.',
              '상단 Active Defects가 줄어드는지, CRITICAL·MAJOR 결함은 그대로인지 봅니다.',
            ],
            figures: { measured: '솔더볼 지름 80 µm', minorCount: '1', activeBefore: '6', activeAfter: '5' },
            result: 'MINOR 결함 1건(C35)만 가성불량으로 처리되고 Active Defects는 6건에서 5건으로 줄어듭니다. CRITICAL·MAJOR 5건은 그대로 남습니다.',
            meaning: '일괄 처리는 허용 공차 이내의 MINOR 결함에만 적용되므로, 판정 시간을 줄이면서도 중요한 결함을 놓치지 않습니다.',
            decision: '허용 공차 이내 MINOR만 일괄로 넘기고, 같은 위치에서 MINOR가 반복되면 공정 원인(리플로 예열, 페이스트 흡습)을 따로 봅니다.',
            tips: [
              '일괄 처리한 결함도 AI 학습 DB에 가성불량 샘플로 쌓입니다.',
              'Class 3 보드는 솔더볼이 도체 간격을 줄이는지 먼저 봅니다.',
            ],
          },
          {
            id: 'PB1-03',
            question: '0201 부품 누락(C02)이 나왔다. 피더 문제인가 노즐 문제인가?',
            coverage: 'partial',
            coverageNote:
              '부품을 어느 노즐·피더가 실장했는지 데이터가 아직 없어, 노즐 상태를 함께 보는 데까지만 할 수 있습니다.',
            demo: {
              model: 'IOT-5G-COMM',
              defectId: 'DEF-101',
              label: 'C02 부품 누락',
              note: 'IOT-5G-COMM · SMT Line 2 · 결함 2건',
            },
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: '3.4 PdM · 노즐 매트릭스', route: '/analytics/pdm' },
            ],
            setup: '데모를 열면 IOT-5G-COMM 보드의 C02(0201 RF 디커플링 커패시터) 누락 결함이 선택됩니다.',
            steps: [
              'C02 카드에서 Measured가 "부품 없음"인지 확인합니다.',
              '3.4 PdM의 마운터 12-노즐 매트릭스에서 노즐별 진공값·자재 낙하 횟수·잔여 수명을 봅니다.',
              '교체 요망·주의 노즐의 정비 순서를 정합니다.',
            ],
            figures: {
              worst: '7', worstVacuum: '-74.2', worstFailures: '39', worstWear: '92', worstRul: '8',
              warn: '4,11', n4Vacuum: '-81', n4Failures: '18', n4Rul: '48', n11Vacuum: '-82.6', n11Failures: '14', n11Rul: '64',
            },
            result: '노즐 7번이 교체 요망입니다(진공 -74.2 kPa, 24시간 자재 낙하 39회, 마모 92%, 잔여 수명 8시간). 4번(-81 kPa, 18회, 48시간)과 11번(-82.6 kPa, 14회, 64시간)은 주의 상태입니다.',
            meaning: '흡착 실패가 노즐 세 개에 몰려 있어 노즐 쪽 원인일 가능성이 큽니다. 다만 C02를 어느 노즐이 실장했는지는 지금 데이터로 확인할 수 없습니다.',
            decision: '노즐 7번은 다음 교대 전에 교체하고, 4·11번은 초음파 세척을 계획합니다. 실장 이력(부품 ↔ 노즐·피더) 연결 기능이 들어오면 C02를 실장한 노즐을 직접 확인합니다.',
            tips: [
              '0201처럼 작은 부품은 노즐 진공이 조금만 떨어져도 흡착을 놓칩니다.',
              '피더 테이프 박리 장력도 함께 점검합니다.',
            ],
          },
        ],
      },
      {
        id: 'pb1-ch2',
        title: '2장. 원인 찾기 (Root Cause)',
        intro: '측정값과 SPC 추세로 불량이 어느 공정에서 생겼는지 좁혀 갑니다.',
        scenarios: [
          {
            id: 'PB1-04',
            question: '미세 피치 QFP 솔더 브리지가 반복된다. 스텐실을 볼까 스퀴지를 볼까?',
            coverage: 'full',
            demo: ECU_DEMO('DEF-001', 'U1 솔더 브리지'),
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'SPC 품질 관리도 · 3D Solder', route: '/analytics/spc' },
              { label: 'Closed-Loop SMT', modal: 'closed-loop' },
            ],
            setup: '데모를 열면 ECU 보드의 U1(QFP-64) 18·19번 핀 사이 솔더 브리지가 선택됩니다.',
            steps: [
              '3D Profiler 탭의 결함 핀별 측정값 표에서 18·19번 핀의 솔더 높이·체적을 봅니다.',
              'SPC 품질 관리도에서 3D Solder (um)를 골라 같은 시각의 샘플이 규격 상한(USL 160 µm)과 관리한계(UCL)를 넘는지 봅니다.',
              'Closed-Loop SMT 창에서 스텐실 와이퍼 주기·스퀴지 압력 보정 제안을 확인합니다.',
            ],
            figures: { pin18: '184', pin19: '180', vol18: '164', vol19: '160', spcTime: '17:28', usl: '160', ucl: '140.5', cpk: '1.03', cpkWithout: '3.93' },
            result: '18·19번 핀 솔더 높이는 184·180 µm(목표 110 µm), 체적은 164·160%입니다. SPC 솔더 높이도 17:28 샘플이 184 µm로 UCL 140.5 µm와 USL 160 µm를 모두 넘고, 이 한 점 때문에 Cpk가 3.93에서 1.03으로 떨어집니다.',
            meaning: '높이와 체적이 함께 크게 늘었으므로 인쇄된 페이스트 양이 많았던 것입니다. 부품을 잘못 놓은 문제가 아닙니다.',
            decision: '인쇄 공정(스텐실 개구부 크기·하부 와이핑 주기)을 먼저 보고, 스퀴지 압력은 그다음에 봅니다.',
            tips: [
              '체적이 150%를 넘으면 스텐실 하부 오염(플럭스 번짐)을 먼저 의심합니다.',
              'SPI(솔더 페이스트 검사) 데이터가 있으면 같은 시각을 비교합니다.',
            ],
          },
          {
            id: 'PB1-05',
            question: '0402 툼스톤이 늘었다. 리플로 프로파일 문제인가?',
            coverage: 'full',
            demo: ECU_DEMO('DEF-002', 'C34 툼스톤'),
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'AI Assistant · Defect RCA', route: '/inspection' },
              { label: '8D Quality Report', modal: 'report-8d' },
            ],
            setup: '데모를 열면 ECU 보드의 C34(0402 커패시터) 툼스톤 결함이 선택됩니다.',
            steps: [
              '결함 카드에서 들림 각과 레시피 허용 각도를 비교합니다.',
              'AI RCA로 원인 진단을 요청합니다. AI 연결이 안 되면 예시 진단이라고 표시됩니다.',
              '8D Quality Report에서 Generate 8D Report Now로 D1~D8 보고서를 만듭니다.',
            ],
            figures: { measured: '들림 각 38.4°', recipeMax: '5' },
            result: '들림 각은 38.4°로 레시피 허용 5.0°를 크게 넘습니다. 8D 보고서는 D1~D8까지 만들어지며, AI 연결이 안 되면 예시 보고서로 표시됩니다.',
            meaning: '툼스톤은 두 패드의 솔더가 녹는 시점이 달라 한쪽이 먼저 당기면서 생깁니다. 패드 열 균형과 예열 속도가 핵심입니다.',
            decision: '양 패드의 서멀 릴리프 형상과 리플로 예열 승온 속도(1.8°C/s 이하)를 함께 확인하고, 8D의 D5 시정조치로 기록합니다.',
            tips: [
              '한쪽 패드만 넓은 동박에 붙어 있으면 열이 빠져 툼스톤이 잘 생깁니다.',
              '8D 보고서는 AI 결과인지 예시인지 화면 상단 안내로 구분합니다.',
            ],
          },
          {
            id: 'PB1-06',
            question: '부품 위치 틀어짐이 관리한계를 넘은 시점은 언제인가?',
            coverage: 'full',
            demo: ECU_DEMO('DEF-004', 'R12 위치 틀어짐'),
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'SPC 품질 관리도 · X-Shift', route: '/analytics/spc' },
            ],
            setup: 'ECU 보드의 R12(0603 저항)가 X축으로 틀어진 결함과, SMT Line 1의 X-Shift SPC 25개 샘플을 씁니다.',
            steps: [
              'R12 카드에서 X·Y 틀어짐을 봅니다.',
              'SPC 품질 관리도에서 X-Shift (mm)를 고르고 관리한계(UCL)를 넘은 점을 찾습니다.',
              'Process Capability (Cpk) 값을 확인합니다.',
            ],
            figures: { r12: 'X 0.16 / Y 0.08 mm', time: '17:28', value: '0.111', ucl: '0.06', usl: '0.08', cpk: '0.84', cpkWithout: '1.47' },
            result: 'R12는 X 0.16 mm 틀어졌습니다. X-Shift는 17:28 샘플이 0.111 mm로 UCL 0.06 mm와 USL 0.08 mm를 모두 넘었고, Cpk는 0.84입니다. 이 한 점을 빼면 Cpk는 1.47입니다.',
            meaning: '공정 전체가 나쁜 것이 아니라 17:28 한 시점의 특수 원인이 공정능력을 끌어내렸습니다.',
            decision: '17:28 전후의 노즐 교체·피더 스플라이스 이력을 확인해 원인을 없앤 뒤 Cpk를 다시 평가합니다.',
            tips: [
              '관리한계를 넘은 점 하나가 Cpk를 크게 바꿀 수 있으니, Cpk만 보지 말고 관리도를 함께 봅니다.',
              '같은 시각 솔더 높이도 튀었다면(PB1-04) 설비 이벤트일 가능성이 큽니다.',
            ],
          },
        ],
      },
      {
        id: 'pb1-ch3',
        title: '3장. 기준과 출하 (Threshold & Release)',
        intro: '가성불량과 유출 사이에서 검사 기준을 정하고, 출하 전 성적서로 마무리합니다.',
        scenarios: [
          {
            id: 'PB1-07',
            question: '가성불량이 너무 많다. 임계값을 얼마나 풀 수 있나?',
            coverage: 'full',
            path: [
              { label: '3.3 Auto-Tune', route: '/analytics/autotune' },
              { label: '검사 레시피 편집기', route: '/recipe' },
            ],
            setup: 'ECU-2026-AUTO 모델의 오토튠 ROC 곡선(7개 임계값 단계)과 추천 파라미터 4개를 씁니다.',
            steps: [
              '3.3 Auto-Tune에서 ROC 곡선의 기준점과 최적점(OPTIMAL)을 비교합니다.',
              '추천 파라미터 표에서 현재값(레시피)과 추천값을 봅니다.',
              '"최적화 파라미터 레시피 즉시 적용"을 누르고, 검사 레시피 편집기에서 바뀐 값을 확인합니다.',
            ],
            figures: {
              baseFcr: '3.4', baseFpy: '96.2', baseEscape: '25',
              optFcr: '0.4', optFpy: '99.4', optEscape: '2',
              nextEscape: '180', tombstoneNow: '5', tombstoneRec: '6',
            },
            result: '기준점은 가성불량률 3.4%, FPY 96.2%, 유출 25 ppm이고, 최적점은 가성불량률 0.4%, FPY 99.4%, 유출 2 ppm입니다. 한 단계 더 풀면 유출이 180 ppm으로 늘어납니다. 툼스톤 허용 각도 추천은 5°에서 6°입니다.',
            meaning: '임계값을 풀수록 가성불량은 줄지만, 어느 지점을 넘으면 실제 불량이 빠져나가는 유출이 급격히 늘어납니다.',
            decision: 'ROC 최적점까지만 완화하고, 유출이 급증하는 단계 앞에서 멈춥니다. 적용 후 레시피 버전을 기록합니다.',
            tips: [
              '가성불량 감소율보다 유출 ppm 변화를 먼저 봅니다.',
              '적용 후 첫 로트는 수동 판정 샘플링을 늘려 유출이 없는지 확인합니다.',
            ],
          },
          {
            id: 'PB1-08',
            question: '출하 전 검사 성적서를 발행해도 되나?',
            coverage: 'full',
            demo: { model: ECU, label: 'ECU 보드 + Line 1 실적', note: '미판정 결함 6건 상태' },
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: '공정 검사 성적서', modal: 'quality-certificate' },
            ],
            setup: '데모를 열면 ECU 보드가 판정 전 상태로 돌아갑니다. 성적서는 보드 판정과 Line 1 실적, SPC Cpk로 채워집니다.',
            steps: [
              '공정 검사 성적서를 열어 도장(PASSED / CONDITIONAL / REJECTED)과 결함 표를 봅니다.',
              '수량·FPY·DPMO·Cpk를 확인합니다.',
              '결함을 모두 판정한 뒤 다시 열어 도장이 바뀌는지 봅니다.',
            ],
            figures: { status: 'REJECTED', inspected: '1420', passed: '1401', failed: '19', fpy: '98.65', dpmo: '14.2', cpk: '0.84' },
            result: '미판정 결함이 있어 성적서는 REJECTED입니다. Line 1 실적은 1,420매 중 합격 1,401·불합격 19, FPY 98.65%, DPMO 14.2이고 Cpk는 0.84입니다.',
            meaning: '성적서는 현재 보드 판정을 그대로 따르므로, 미판정이 남은 보드는 출하 승인을 받을 수 없습니다.',
            decision: '미판정이 0건이 될 때까지 발행을 보류합니다. Cpk가 1.33 미만이면 출하 승인권자 검토 의견을 함께 붙입니다.',
            tips: [
              '전자서명·위변조 방지 해시는 아직 연동되지 않은 데모 성적서입니다.',
              '폐기(SCRAPPED) 결함이 있으면 보드는 REJECTED로 남습니다.',
            ],
          },
        ],
      },
    ],
  },
];

export const allScenarios = (): PlaybookScenario[] =>
  PLAYBOOKS.flatMap((pb) => pb.chapters.flatMap((ch) => ch.scenarios));
