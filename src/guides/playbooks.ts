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
  /** true면 설비 상태(노즐·오븐·스퀴지)와 정비 이력도 처음으로 되돌린다 */
  equipment?: boolean;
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

// Playbook-04: 보드와 함께 설비 상태(노즐·오븐·스퀴지)와 정비 이력도 처음으로 되돌린다
const EQUIP_DEMO = (label: string): PlaybookDemo => ({
  model: ECU,
  label,
  note: 'ECU-2026-AUTO · SMT Line 1 · 설비 상태와 정비 이력도 처음으로',
  equipment: true,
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
              baseFcr: '3.4', baseFpy: '96.2', baseEscape: '1.3',
              optFcr: '0.4', optFpy: '99.4', optEscape: '2',
              nextEscape: '7.3', escapeLimit: '5', tombstoneNow: '5', tombstoneRec: '6',
            },
            result: '기준점은 가성불량률 3.4%, FPY 96.2%, 유출 1.3 ppm이고, 최적점은 가성불량률 0.4%, FPY 99.4%, 유출 2 ppm입니다. 가성불량은 크게 줄고 유출은 조금 늘지만 허용치 5 ppm 안입니다. 한 단계 더 풀면 유출이 7.3 ppm으로 허용치를 넘습니다. 툼스톤 허용 각도 추천은 5°에서 6°입니다.',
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
  {
    id: 'playbook-02',
    code: 'Playbook-02',
    title: '신규 모델 도입과 다라인 운영',
    summary:
      '신규 모델 검사 프로그램 만들기, 룰 밖의 이상 잡기, 여러 라인 운영과 추적까지 AOI 프로그래머와 생산 관리자가 자주 만나는 여덟 상황을 따라 합니다.',
    audience: 'NPI(신규 모델 도입) 엔지니어, AOI 프로그래머, 다라인 생산·품질 관리자',
    chapters: [
      {
        id: 'pb2-ch1',
        title: '1장. 신규 모델 도입 (NPI)',
        intro: 'CAD 데이터로 검사 프로그램 뼈대를 만들고, 오토티칭과 조명 보정으로 첫 레시피를 다듬는 흐름입니다.',
        scenarios: [
          {
            id: 'PB2-01',
            question: '신규 모델 Centroid CSV를 받았다. 검사 프로그램 뼈대를 어떻게 만드나?',
            coverage: 'partial',
            coverageNote: '부품 위치·패키지만 불러옵니다. Gerber 레이어 해석과 패드 형상은 데모에 없습니다.',
            path: [
              { label: 'CAD / BOM Import', modal: 'gerber-bom' },
              { label: '3D 검사 캔버스', route: '/inspection' },
            ],
            setup: 'CAD / BOM Import 창에는 U1·U2·C34·R12·D2 다섯 부품의 예시 Centroid CSV가 들어 있습니다.',
            steps: [
              'CSV 열 순서(RefDes, Package, Value, PosX_mm, PosY_mm, Rotation, Side)를 확인합니다.',
              'Load into 3D AOI Canvas를 누릅니다.',
              'PCB 목록에 Custom-Imported-PCB가 생기고, 상단 상태가 NOT INSPECTED, Active Defects가 0인지 봅니다.',
            ],
            figures: { parts: '5', defects: '0', status: 'NOT INSPECTED' },
            result: '부품 5개가 들어간 보드가 만들어지고, 아직 검사 전이라 결함은 0건, 상태는 NOT INSPECTED입니다.',
            meaning: 'CAD 불러오기는 검사 위치를 잡는 단계일 뿐 판정이 아닙니다. 이 보드에는 아직 레시피도 없습니다.',
            decision: '불러온 뒤 바로 Auto-Teaching으로 기준 보드를 학습시키고, 레시피가 생긴 다음에 첫 검사를 돌립니다.',
            tips: [
              'Rotation 열은 CAD 실장 각도입니다. 측정된 들림 각이나 틀어짐 값을 넣지 않습니다.',
              '같은 RefDes가 두 줄이면 부품이 겹쳐 두 개로 들어가니, 불러오기 전에 BOM 중복을 지웁니다.',
            ],
          },
          {
            id: 'PB2-02',
            question: '오토티칭이 만든 레시피를 기존 모델에 바로 배포해도 되나?',
            coverage: 'full',
            demo: { model: ECU, label: 'ECU 보드 + Rev 3.4 레시피', note: '검증된 ECU 레시피가 있는 상태' },
            path: [
              { label: 'Auto-Teaching (CAD)', modal: 'auto-teaching' },
              { label: '검사 레시피 편집기', route: '/recipe' },
            ],
            setup: 'ECU 보드에는 검증된 Rev 3.4 레시피가 있습니다. Auto-Teaching 2단계에는 휨 메시와 피듀셜 3점 정합 결과가 있습니다.',
            steps: [
              '2단계에서 최대 휨(+90 / -45 µm)과 FID3 오프셋(dX 19.5 µm)을 확인합니다.',
              '4단계 미리보기의 브리지 임계값·툼스톤 각·솔더 높이 창·위치 공차를 봅니다.',
              '"배포하면 레시피 값이 바뀝니다" 목록에서 느슨해지는 기준 수를 셉니다.',
              'Deploy를 누르면 확인창이 뜹니다. 취소하고 레시피 편집기가 Rev 3.4 그대로인지 봅니다.',
            ],
            figures: { warpMax: '+90', warpMin: '-45', fid3: '19.5', changes: '7', looser: '7', bridge: '92 → 88', shift: '0.05 → 0.08' },
            result: '오토티칭 레시피는 Rev 3.4와 7개 값이 다르고 7개 모두 기준이 느슨해집니다(브리지 92→88%, 위치 공차 ±0.05→±0.08 mm 등).',
            meaning: '오토티칭은 기준 보드 몇 장의 자연 편차로 시작값을 만드는 기능입니다. 양산에서 다듬은 레시피보다 느슨한 것이 정상입니다.',
            decision: '검증된 레시피가 있는 모델에는 배포하지 않습니다. 레시피가 없는 신규 모델의 첫 레시피로만 쓰고, 첫 로트 뒤 Auto-Tune으로 조입니다.',
            tips: [
              '휨이 ±100 µm에 가까우면 Auto-Z 초점만 믿지 말고 지그나 백업 핀을 먼저 봅니다.',
              '골든 보드는 서로 다른 로트에서 고릅니다. 같은 로트 10장은 편차를 작게 잡습니다.',
            ],
          },
          {
            id: 'PB2-03',
            question: '광택 부품 반사로 오검출이 난다. 조명 앙상블 보정으로 줄어드나?',
            coverage: 'partial',
            coverageNote: '자동 보정 결과는 골든 보드 수·평균 SNR·편광 필터로 계산하는 데모 모델입니다. 실제 카메라 영상은 쓰지 않습니다.',
            path: [{ label: '3.6 앙상블', route: '/analytics/ensemble' }],
            setup: '골든 보드 5장이 앙상블에 들어 있고, 지금 보정 상태는 난반사 억제 88.4%입니다.',
            steps: [
              '골든 보드 DB 탭에서 5장의 SNR과 반사 분산을 봅니다.',
              '1-Click 앙상블 자동 보정을 누릅니다.',
              '난반사 억제율·솔더 엣지 기울기 이득·신뢰도 포괄률이 얼마나 바뀌는지 봅니다.',
            ],
            figures: { samples: '5', snrMean: '48.0', glare: '88.4 → 92.1', edge: '42.6 → 48.5', coverage: '99.85 → 99.94' },
            result: '골든 보드 5장의 SNR 평균은 48.0 dB이고, 자동 보정 후 난반사 억제는 88.4%→92.1%, 엣지 이득 42.6%→48.5%, 포괄률 99.85%→99.94%입니다.',
            meaning: '반사가 강한 IC 리드와 칩 단자에서 엣지를 더 또렷하게 잡아 오검출 원인을 줄입니다.',
            decision: '보정 뒤 같은 로트를 다시 검사해 가성불량 수를 비교하고, 줄지 않으면 조명이 아니라 임계값(Auto-Tune)을 봅니다.',
            tips: ['SNR이 가장 낮은 골든 보드(46.8 dB)부터 다시 찍으면 앙상블 품질이 올라갑니다.'],
          },
        ],
      },
      {
        id: 'pb2-ch2',
        title: '2장. 룰 밖의 이상과 다른 제품',
        intro: '규칙 검사로 잡히지 않는 이상과, 다른 모델 보드의 판정 근거를 다룹니다.',
        scenarios: [
          {
            id: 'PB2-04',
            question: '플럭스 잔여물·스크래치는 어떻게 잡나? 이상 감지 컷오프를 얼마나 올려도 되나?',
            coverage: 'full',
            demo: { model: ECU, label: 'ECU 보드 골든 마스터 비교', note: '이상 영역 4건' },
            path: [{ label: '3.2 Anomaly', route: '/analytics/anomaly' }],
            setup: 'ECU 보드를 골든 레퍼런스와 비교하면 이상 영역 4건이 잡힙니다. 컷오프는 35점입니다.',
            steps: [
              '이상 영역 목록에서 점수와 심각도를 봅니다(84.5 MAJOR, 68.2 CRITICAL, 52.0, 38.6).',
              '컷오프 슬라이더를 70으로 올리고 목록과 골든 일치율을 봅니다.',
              'CRITICAL 스크래치가 목록에서 빠지는지 확인합니다.',
            ],
            figures: { count35: '4', sim35: '89.9', count70: '1', sim70: '96.2', criticalScore: '68.2' },
            result: '컷오프 35에서는 4건·일치율 89.9%, 70에서는 1건·96.2%입니다. 70으로 올리면 C12 옆 CRITICAL 스크래치(68.2점)가 빠집니다.',
            meaning: '이상 점수는 심각도와 같은 순서가 아닙니다. 점수가 낮은 CRITICAL 이상이 있을 수 있습니다.',
            decision: '컷오프는 CRITICAL 이상의 최저 점수(68.2)보다 낮게, 예를 들어 65 이하로 둡니다. 가성 이상은 컷오프가 아니라 노이즈 필터로 줄입니다.',
            tips: ['다른 모델은 골든 레퍼런스가 따로 있어야 합니다. 데모에서는 ECU 보드에만 이상 영역 데이터가 있습니다.'],
          },
          {
            id: 'PB2-05',
            question: '5G 모듈 QFN 리드가 들렸다. 판정 근거 수치는 무엇인가?',
            coverage: 'full',
            demo: { model: 'IOT-5G-COMM', defectId: 'DEF-102', label: 'U1 QFN 리드 들림', note: 'IOT-5G-COMM · SMT Line 2 · 결함 2건' },
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'Triage · 3D Profiler', route: '/inspection' },
            ],
            setup: 'IOT-5G-COMM 보드 U1(QFN-36) 6번 핀이 패드 면에서 들렸습니다. 이 모델 레시피의 동일평면도 한계는 25 µm입니다.',
            steps: [
              'U1 카드에서 측정값(리드 들림 32 µm)과 규격(Max Coplanarity 25um)을 봅니다.',
              '3D Profiler 탭에서 Lead Lift와 Coplanarity 칸이 같은 값인지, 한계가 25 µm인지 봅니다.',
              'Confirm NG로 실불량 판정합니다.',
            ],
            figures: { measured: '리드 들림 32 µm', limit: '25', over: '7' },
            result: '리드 들림 32 µm는 한계 25 µm를 7 µm 넘습니다. Profiler의 동일평면도 칸도 32 µm로 빨갛게 표시됩니다.',
            meaning: '리드 들림은 필렛 높이가 아니라 동일평면도로 판정합니다. 들린 리드는 전기 시험을 통과해도 진동·열충격에서 끊어질 수 있습니다.',
            decision: '실불량으로 판정하고 리워크(재리플로 또는 국부 재납)로 보냅니다. 같은 핀에서 반복되면 부품 리드 평탄도와 스텐실 개구부를 확인합니다.',
            tips: ['0201·QFN이 많은 Line 2 보드는 레시피 한계가 ECU(35 µm)보다 엄격한 25 µm입니다.'],
          },
        ],
      },
      {
        id: 'pb2-ch3',
        title: '3장. 다라인 운영과 추적',
        intro: '여러 라인의 효율과 레시피를 한곳에서 보고, 보드 이력과 판정 학습까지 이어 가는 흐름입니다.',
        scenarios: [
          {
            id: 'PB2-06',
            question: '4개 라인 중 어디부터 봐야 하나? 뒤처진 레시피는 일괄 배포로 올려도 되나?',
            coverage: 'full',
            path: [
              { label: '3.1 Fleet · 라인별 OEE', route: '/analytics/fleet' },
              { label: '3.1 Fleet · 레시피 일괄 배포', route: '/analytics/fleet' },
            ],
            setup: '4개 라인이 모두 가동 중입니다. Line 3(전력·인버터)는 PPM 경고 상태이고 레시피가 v2.4.9입니다.',
            steps: [
              '라인별 OEE에서 가동률·성능·양품률과 결함 수를 비교합니다.',
              'Line 3의 관제 라인 전환을 누르고, 상단 칩의 PCB가 PWR-INV-V2로 바뀌는지 봅니다.',
              '레시피 일괄 배포 탭에서 배포 모델을 PWR-INV-V2로 고르고, 대상이 Line 3 하나만 선택되는지 봅니다.',
            ],
            figures: { fleetOee: '87.8', line3Oee: '72.6', line3A: '88.5', line3P: '85.0', line3Q: '96.5', line3Defects: '27', targets: 'LINE-03' },
            result: '플릿 평균 OEE는 87.8%이고 Line 3가 72.6%(가동 88.5% × 성능 85.0% × 양품 96.5%)로 가장 낮습니다. PWR-INV-V2 레시피는 그 모델을 생산하는 Line 3에만 배포할 수 있습니다.',
            meaning: 'Line 3은 세 요소가 모두 낮아 한 가지 원인이 아닙니다. 레시피는 모델 전용이라 다른 모델 라인에 같은 레시피를 보내면 판정 기준이 틀어집니다.',
            decision: 'Line 3의 레시피를 먼저 최신으로 올리고, 비계획 정지 25분과 결함 27건의 원인을 따로 봅니다.',
            tips: [
              'OEE 양품률은 리워크 후 기준이라 AOI 직통율(FPY)과 다를 수 있습니다.',
              '다른 모델이 도는 라인은 배포 대상에서 꺼져 있고 "모델 다름"으로 표시됩니다.',
            ],
          },
          {
            id: 'PB2-07',
            question: '고객 클레임 보드의 검사 이력을 시리얼로 찾을 수 있나?',
            coverage: 'partial',
            coverageNote: '지금 보드 한 장과 같은 모델의 예시 이력만 보입니다. 실제 MES 연동은 없습니다.',
            demo: { model: ECU, label: 'ECU 보드 이력', note: 'ECU-2026-AUTO · 결함 6건' },
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'Triage · MES Audit', route: '/inspection' },
            ],
            setup: 'MES Audit 탭 맨 위에 지금 보고 있는 보드가, 그 아래에 같은 모델의 이전 이력이 나옵니다.',
            steps: [
              'MES Audit 탭에서 맨 위 줄이 지금 보드 바코드인지 봅니다.',
              '검색창에 바코드 일부(SN88914)를 넣어 한 줄만 남는지 봅니다.',
              'Export MES CSV로 이력을 내려받아 클레임 회신에 붙입니다.',
            ],
            figures: { serial: 'ECU-2026-SN88914-B02', status: 'FAIL', defectCount: '6', rows: '6' },
            result: '맨 위에 ECU-2026-SN88914-B02가 FAIL·결함 6건으로 나오고, 같은 모델 이력 5건과 합쳐 6줄입니다.',
            meaning: '보드 바코드로 검사 시각·판정·결함 수·작업자를 바로 찾을 수 있어 클레임 범위(같은 로트) 판단이 빨라집니다.',
            decision: '클레임 보드와 같은 로트에서 FAIL·REWORK 보드를 먼저 뽑아 추가 확인 대상으로 삼습니다.',
            tips: ['가성불량으로 처리한 결함은 MES 결함 수에서 빠집니다.'],
          },
          {
            id: 'PB2-08',
            question: '판정 결과를 AI 학습에 반영하면 실제로 좋아지나?',
            coverage: 'partial',
            coverageNote: '학습 DB는 서버 메모리에 있고, 서버가 다시 시작되면 이 브라우저에 저장된 기록으로 되살립니다. 여러 사람이 함께 쓰는 DB는 아닙니다.',
            demo: { model: 'IOT-5G-COMM', defectId: 'DEF-102', label: 'U1 리드 들림 판정 → 학습', note: 'IOT-5G-COMM · 결함 2건' },
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'Defect Learning DB', modal: 'defect-learning' },
            ],
            setup: '학습 DB에는 학습된 샘플 3건이 있고, 모델은 AOI-Vision-Core-v2.5.4입니다.',
            steps: [
              'U1 리드 들림을 Confirm NG로 판정합니다(학습 대기열 +1).',
              'Defect Learning DB를 열고 신규 샘플로 모델 재학습을 누릅니다.',
              '정확도·가성불량률·유출률과 모델 버전이 바뀌는지 봅니다.',
              '한 번 더 누르고, 새 샘플이 없다는 안내와 함께 값이 그대로인지 봅니다.',
            ],
            figures: { recall: '99.42 → 99.5', falseCall: '0.38 → 0.33', escape: '12 → 10', version: 'AOI-Vision-Core-v2.5.5' },
            result: '새 샘플 1건으로 재학습하면 정확도 99.42%→99.5%, 가성불량률 0.38%→0.33%, 유출 12→10 PPM, 모델은 v2.5.5가 됩니다. 새 샘플 없이 다시 누르면 값이 바뀌지 않습니다.',
            meaning: '판정이 쌓여야 모델이 좋아집니다. 재학습 버튼만 누른다고 지표가 오르지 않습니다.',
            decision: '실불량·가성불량 판정이 일정 수(예: 모델당 20건) 쌓이면 재학습하고, 재학습 전후 같은 로트로 가성불량 수를 비교합니다.',
            tips: ['리드 들림·솔더볼·위치 틀어짐도 결함 유형 필터로 골라 볼 수 있습니다.'],
          },
        ],
      },
    ],
  },
  {
    id: 'playbook-03',
    code: 'Playbook-03',
    title: '수리·설비 정비와 품질 보고',
    summary:
      '불량 보드를 제대로 고쳤는지, 같은 불량이 다시 나지 않게 설비를 보정할지 정비할지, 고객에게 무엇을 보고할지 리워크 작업자와 설비·품질 담당자가 자주 만나는 여덟 상황을 따라 합니다.',
    audience: '리워크 작업자, SMT 설비 보전 담당, 품질 보증(QA) 엔지니어',
    chapters: [
      {
        id: 'pb3-ch1',
        title: '1장. 리워크와 재검사 (Rework)',
        intro: 'IPC-7711 리워크 화면에서 수리 방법·온도·가열 시간이 결함에 맞는지 재검사로 확인합니다.',
        scenarios: [
          {
            id: 'PB3-01',
            question: '다이오드 D2가 거꾸로 붙었다. 인두로 손보면 되나?',
            coverage: 'full',
            demo: { model: 'ECU-2026-AUTO', defectId: 'DEF-003', label: 'D2 극성 반대', note: 'ECU-2026-AUTO · SMT Line 1 · 결함 6건' },
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'Triage · Rework → Rework Bench', route: '/inspection' },
            ],
            setup: 'ECU 보드 D2(TVS 다이오드)의 캐소드 띠가 Pin 1에서 검출됐습니다(회전 180°).',
            steps: [
              'D2를 고르고 Rework로 판정한 뒤 Launch IPC-7711 Soldering Rework Bench를 누릅니다.',
              '2단계에서 인두 보정(Micro Soldering Iron)을 고르고, 3단계에서 가열을 10초쯤 한 뒤 4단계 재검사를 누릅니다.',
              '재검사가 FAIL이면 부품 교체(Replace Component)를 고르고 245°C로 30초 이상 다시 가열해 재검사합니다.',
            ],
            figures: { iron: 'FAIL', replace: 'PASS', minSec: '25', temp: '245' },
            result: '인두 보정으로는 재검사 FAIL이고 "필요한 방법: 부품 교체"가 나옵니다. 부품 교체를 245°C에서 25초 이상 가열하면 PASS가 나오고 출하(Release)가 열립니다.',
            meaning: '극성 반대는 솔더 형상이 아니라 부품 방향 문제라서, 솔더만 다시 녹여서는 고쳐지지 않습니다. 떼어 낸 부품은 열 손상을 확인한 뒤 새 부품으로 바꿉니다.',
            decision: '극성 반대·부품 누락은 부품 교체로만 수리합니다. 같은 릴에서 반복되면 리워크보다 피더 릴 방향 확인이 먼저입니다(PB3-03 Closed-Loop의 "사람 확인" 항목).',
            tips: ['재검사 FAIL 뒤 다시 가열하면 가열 시간은 0초부터 새로 잽니다.'],
          },
          {
            id: 'PB3-02',
            question: 'C34 툼스톤을 열풍으로 다시 붙인다. 온도는 몇 °C로 할까?',
            coverage: 'full',
            demo: { model: 'ECU-2026-AUTO', defectId: 'DEF-002', label: 'C34 툼스톤', note: 'ECU-2026-AUTO · 무연 솔더 SAC305' },
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'Triage · Rework → Rework Bench', route: '/inspection' },
            ],
            setup: 'C34(0402 커패시터)가 38.4° 들렸습니다. 기본 솔더는 무연 SAC305입니다.',
            steps: [
              'C34를 Rework로 판정하고 Rework Bench를 엽니다. 2단계에서 열풍 리플로우(Hot Air Reflow)를 고릅니다.',
              '3단계 Target Temp를 220°C(SnPb)로 두고 30초 가열한 뒤 재검사합니다.',
              '다시 245°C로 바꿔 30초 가열하고 재검사합니다. 350°C도 시험해 봅니다.',
            ],
            figures: { low: '220', high: '350', ok: '245', hotAirMax: '260', maxSec: '90' },
            result: '220°C는 "무연 솔더는 245°C 이상" 이유로 FAIL, 350°C는 "열풍은 260°C까지" 이유로 FAIL입니다. 245°C·30초는 PASS입니다. 90초를 넘겨 가열해도 FAIL입니다.',
            meaning: '무연 솔더는 유연(SnPb)보다 녹는점이 높아 220°C로는 냉납이 남고, 너무 높거나 오래 가열하면 0402 같은 작은 칩과 패드가 손상됩니다.',
            decision: '리워크 표준 온도를 솔더 합금별로 정하고(무연 245~260°C), 가열 시간 상한(90초)을 작업 지시서에 적습니다.',
            tips: ['툼스톤이 같은 위치에서 반복되면 리워크보다 리플로우 소크 구간 보정(PB3-03)을 먼저 봅니다.'],
          },
        ],
      },
      {
        id: 'pb3-ch2',
        title: '2장. 설비로 되돌리기 (Closed-Loop · PdM)',
        intro: 'AOI 결함을 설비 보정값으로 되돌릴지, 보정 대신 정비가 먼저인지 3.4 PdM 데이터와 함께 판단합니다.',
        scenarios: [
          {
            id: 'PB3-03',
            question: 'R12가 0.16 mm 틀어졌다. 마운터에 어떤 보정값을 보내나?',
            coverage: 'full',
            demo: { model: 'ECU-2026-AUTO', defectId: 'DEF-004', label: 'R12 틀어짐 → Closed-Loop', note: 'ECU-2026-AUTO · 미처리 결함 6건' },
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: 'Closed-Loop SMT', modal: 'closed-loop' },
            ],
            setup: 'R12(0603 저항)가 X 0.16 mm, Y 0.08 mm 틀어졌습니다. 같은 보드에 브리지·툼스톤·극성 반대·솔더 부족도 있습니다.',
            steps: [
              '사이드바 Closed-Loop SMT를 엽니다.',
              'Mounter 칸의 "R12 실장 위치" 보정값과 각 칸의 "보정값 / 정비 먼저 / 사람 확인" 표시를 봅니다.',
              '보정값 보내기 버튼에 적힌 건수를 확인합니다.',
            ],
            figures: { offset: 'X -0.160 mm / Y -0.080 mm', sendCount: '4', maintenance: '3', manual: 'D2' },
            result: 'R12는 X -0.160 mm / Y -0.080 mm 보정값이 나옵니다. 보낼 수 있는 보정값은 4건(R12·U1·Q1·C34)이고, 정비 먼저 3건(노즐 #7·Zone 8·스퀴지), 사람 확인 1건(D2 극성)입니다.',
            meaning: '측정된 틀어짐을 반대로 보정하면 다음 보드부터 같은 위치 불량이 줄어듭니다. 극성 반대처럼 위치값으로 못 고치는 결함은 보정 대상이 아닙니다.',
            decision: '보정값은 보내되, 정비 먼저 항목이 있는 설비는 정비를 끝낸 뒤 보정합니다. 보정 뒤 같은 로트를 다시 검사해 틀어짐이 줄었는지 SPC로 확인합니다.',
            tips: ['데모에서는 보내기가 실제 설비로 전송되지 않습니다.'],
          },
          {
            id: 'PB3-04',
            question: '5G 보드에서 부품 누락이 났다. 마운터 보정으로 해결되나?',
            coverage: 'full',
            demo: { model: 'IOT-5G-COMM', defectId: 'DEF-101', label: 'C02 누락 → 노즐 #7', note: 'IOT-5G-COMM · SMT Line 2' },
            path: [
              { label: 'Closed-Loop SMT', modal: 'closed-loop' },
              { label: '3.4 PdM', route: '/analytics/pdm' },
            ],
            setup: '5G 보드 C02(0201 커패시터)가 누락됐습니다. 3.4 PdM에는 노즐 #7 경보가 떠 있습니다.',
            steps: [
              'Closed-Loop SMT를 열어 보낼 보정값이 몇 건인지 봅니다.',
              'Mounter 칸의 노즐 #7 "정비 먼저" 항목을 봅니다.',
              '3.4 PdM의 Mounter Nozzles 탭에서 노즐 #7의 진공·픽업 미스·남은 수명을 확인하고 교체합니다.',
            ],
            figures: { sendCount: '0', vacuum: '78.1', rul: '8', fails: '39' },
            result: '5G 보드에서는 보낼 보정값이 0건이고, 노즐 #7이 진공 78.1%·남은 수명 8h로 "정비 먼저"입니다. PdM에서는 24시간 픽업 미스가 39회입니다.',
            meaning: '부품 누락은 위치 보정 문제가 아니라 노즐이 부품을 집지 못한 문제일 가능성이 큽니다. 보정값을 보내도 누락은 줄지 않습니다.',
            decision: '노즐 #7을 교체·세척한 뒤 픽업 미스가 줄었는지 봅니다. 노즐 교체 전까지 Line 2 0201 부품의 누락 검사를 강화합니다.',
            tips: ['어느 부품을 어느 노즐이 집었는지 데이터는 아직 없어, 노즐과 부품을 직접 잇지는 못합니다(PB1-03과 같은 제한).'],
          },
          {
            id: 'PB3-05',
            question: '리플로우 Zone 8 피크 온도가 3.2°C 낮다. 설정값을 올리면 되나?',
            coverage: 'full',
            path: [
              { label: '3.4 PdM', route: '/analytics/pdm' },
              { label: 'Closed-Loop SMT', modal: 'closed-loop' },
            ],
            setup: '3.4 PdM의 Reflow Oven 탭에서 Zone 8이 DEGRADED입니다.',
            steps: [
              '3.4 PdM Reflow Oven 탭에서 Zone 8의 설정·실제 온도, 히터 전류, 팬 진동을 봅니다.',
              'Closed-Loop SMT의 Reflow 칸에서 Zone 8 항목이 보정값인지 정비 먼저인지 봅니다.',
              'PdM 개요의 Zone 8 경보에서 작업지시를 만듭니다.',
            ],
            figures: { set: '250', actual: '246.8', delta: '-3.2', vibration: '4.8', rul: '42' },
            result: 'Zone 8은 설정 250°C, 실제 246.8°C(-3.2°C), 팬 진동 4.8 mm/s로 다른 존(0.8~1.8)보다 큽니다. Closed-Loop에서는 "정비 먼저"이고, PdM 남은 수명은 42h입니다.',
            meaning: '히터 전류가 높은데도 온도가 못 따라가고 팬이 떨리면, 설정값을 올려도 히터에 무리만 갑니다. 원인은 SSR(전력 릴레이)이나 송풍기 베어링입니다.',
            decision: '설정값 보정 대신 정비 작업지시를 내고, 정비 전까지 BGA·대형 부품 보드는 피크 온도를 프로파일러로 따로 측정합니다.',
            tips: ['피크 온도가 낮으면 냉납·BGA 접합 불량이 늘어 AOI로는 늦게 보입니다.'],
          },
          {
            id: 'PB3-06',
            question: '스퀴지 인쇄 횟수가 42,800회다. 지금 바꿔야 하나?',
            coverage: 'full',
            path: [{ label: '3.4 PdM', route: '/analytics/pdm' }],
            setup: '스크린프린터 스퀴지 SQ-YAMAHA-2026-B1의 정격 수명은 50,000회입니다.',
            steps: [
              '3.4 PdM의 SPI Squeegee 탭에서 인쇄 횟수, 좌우 압력 차, 상태를 봅니다.',
              '교정(Calibrate)을 누르고 좌우 압력 차가 어떻게 바뀌는지 봅니다.',
              '개요의 스퀴지 경보에서 남은 시간과 권고 조치를 봅니다.',
            ],
            figures: { cycles: '42800', rated: '50000', ratio: '85.6', delta: '0.35', after: '0.05', rul: '120' },
            result: '42,800 / 50,000회로 수명의 85.6%입니다. 좌우 압력 차 0.35 kg은 교정 뒤 0.05 kg이 되고 상태가 NORMAL로 바뀝니다. 남은 시간은 120h입니다.',
            meaning: '지금은 교체보다 교정이 먼저입니다. 압력 차가 크면 좌우 페이스트 두께가 달라져 브리지·솔더 부족이 한쪽에 몰립니다.',
            decision: '지금 교정하고, 예비 스퀴지를 확보해 주말 정기 정비 때 교체를 예약합니다.',
            tips: ['교정 결과는 이 화면 안에서만 바뀌고, Closed-Loop 화면의 정비 표시에는 아직 반영되지 않습니다(데모 제한).'],
          },
        ],
      },
      {
        id: 'pb3-ch3',
        title: '3장. 보고와 현장 확인 (8D · Smartphone)',
        intro: '고객 보고서 초안과 현장 사진 검사 결과를 그대로 믿어도 되는지 확인합니다.',
        scenarios: [
          {
            id: 'PB3-07',
            question: '5G 보드 고객 클레임에 8D 초안을 바로 보내도 되나?',
            coverage: 'partial',
            coverageNote: 'AI 연결이 안 되면 이 보드 결함으로 만든 예시 보고서가 나옵니다. AI가 연결되면 내용은 AI 답에 따라 달라집니다.',
            demo: { model: 'IOT-5G-COMM', label: '5G 보드 8D 초안', note: 'IOT-5G-COMM · 결함 2건' },
            path: [
              { label: '3D 검사 캔버스', route: '/inspection' },
              { label: '8D Quality Report', modal: 'report-8d' },
            ],
            setup: '5G 보드에는 C02 부품 누락(CRITICAL)과 U1 리드 들림(MAJOR)이 있습니다.',
            steps: [
              '8D Quality Report를 열고 보고서를 생성합니다.',
              'AI 연결 실패 안내가 나오면 예시 보고서의 D2(문제 설명)와 D3(봉쇄 조치)에 나온 라인·결함이 이 보드와 같은지 봅니다.',
              'D4의 5 Why가 3.4 PdM의 노즐 #7 경보와 맞는지 확인합니다.',
            ],
            figures: { defects: '2', main: 'C02 부품 누락', line: 'SMT Line 2 (5G High Density)' },
            result: '예시 보고서 D2는 "미처리 결함 2건(부품 누락 1건, 리드 들림 1건), 가장 심각한 결함 C02 부품 누락"이고, D3 봉쇄 조치는 SMT Line 2 기준입니다. D4는 노즐 진공·PdM 경보로 이어집니다.',
            meaning: '예시 보고서는 이 보드 결함으로 뼈대를 잡아 주지만, 담당자·원인·대책은 현장에서 확인한 사실이 아닙니다.',
            decision: '초안은 내부 검토용으로만 쓰고, 노즐 #7 교체 결과와 재발 방지 확인(D6)을 채운 뒤 고객에게 보냅니다.',
            tips: ['예전에는 어느 보드든 "SMT Line 1·솔더 브리지" 예시 문구가 나왔습니다.'],
          },
          {
            id: 'PB3-08',
            question: '시제품을 휴대폰으로 찍었더니 불량 2건이 나왔다. 이 결과로 판정해도 되나?',
            coverage: 'partial',
            coverageNote: '휴대폰 사진을 실제로 분석하지 않고, 데모 예시 결과 2건을 보여 줍니다.',
            path: [{ label: 'Smartphone AOI', modal: 'smartphone-camera' }],
            setup: '개발 시제품을 휴대폰 카메라로 찍어 검사 보드로 등록하려 합니다.',
            steps: [
              'Smartphone AOI를 열고 Snap PCBA Photo를 누릅니다. 카메라가 없으면 예시 이미지로 찍힙니다.',
              'Identified Anomalies에 "데모 예시" 표시와 결함 2건(C14 툼스톤, R21 브리지)을 봅니다.',
              'Import into 3D AOI Studio를 누르고, 3D 검사 캔버스의 C14 카드에서 측정 각도와 규격(Max Lift Angle 5.0 deg)을 비교합니다.',
            ],
            figures: { count: '2', angle: '18.5', limit: '5.0' },
            result: '예시 결과는 2건이고, C14는 18.5°로 툼스톤 한계 5.0°를 넘습니다. 두 결과 모두 "데모 예시 결과"로 표시됩니다.',
            meaning: '휴대폰 사진은 조명·거리·초점이 일정하지 않아, 실제 분석이 붙더라도 양산 AOI만큼 믿을 수 없습니다.',
            decision: '휴대폰 결과는 시제품 확인과 공유용으로만 쓰고, 출하 판정은 양산 3D AOI 재검사로 합니다.',
            tips: ['휴대폰으로 등록한 보드도 3D 검사 캔버스에서 판정 기록(MES·학습 DB)이 남습니다.'],
          },
        ],
      },
    ],
  },
  {
    id: 'playbook-04',
    code: 'Playbook-04',
    title: '교대 운영: 경보부터 정비 기록·인계까지',
    summary:
      '교대를 시작해 알림을 고르고, 노즐·오븐을 정비해 기록하고, 다음 교대에 넘기기까지 한 교대(8시간) 동안 만나는 여덟 상황입니다. 정비 결과는 3.4 PdM, 알림 종, Closed-Loop, 교대 인계 요약에 함께 반영됩니다.',
    audience: 'SMT 라인 반장·교대 조장, 설비 보전 담당, AOI 판정 작업자',
    chapters: [
      {
        id: 'pb4-ch1',
        title: '1장. 교대 시작 점검 (Shift Start)',
        intro: '교대를 넘겨받으면 무엇이 급한지부터 정합니다. 알림 종과 설비 건전도가 그 출발점입니다.',
        scenarios: [
          {
            id: 'PB4-01',
            question: '교대를 시작했다. 알림 종 3건 중 무엇부터 처리하나?',
            coverage: 'full',
            demo: EQUIP_DEMO('처음 설비 상태'),
            path: [
              { label: '3D 검사 캔버스 · 알림 종', route: '/inspection' },
              { label: '3.4 PdM', route: '/analytics/pdm' },
            ],
            setup: '데모를 열면 ECU 보드 판정과 설비 상태(노즐·오븐·스퀴지), 정비 이력이 모두 처음으로 돌아갑니다.',
            steps: [
              '헤더 오른쪽 알림 종을 눌러 알림 목록과 등급(CRITICAL·WARNING)을 봅니다.',
              '노즐 #7 알림을 눌러 3.4 PdM으로 이동하고, 경보 카드의 남은 수명(RUL)을 비교합니다.',
              '미판정 결함 알림을 눌러 3D 검사 캔버스의 Triage 목록으로 돌아옵니다.',
            ],
            figures: { notices: '3', pending: '6', n7Rul: '8', z8Rul: '42' },
            result: '알림은 3건입니다. 미판정 결함 6건(CRITICAL), 노즐 #7 진공 붕괴(CRITICAL, 남은 수명 8h), 리플로우 Zone 8 히터·팬 이상(WARNING, 남은 수명 42h)입니다.',
            meaning: '노즐 #7은 한 교대(8시간) 안에 고장이 예측돼, 그대로 두면 부품 누락 불량이 계속 생깁니다. Zone 8은 42시간 여유가 있어 이번 교대 안에 점검 일정을 잡으면 됩니다.',
            decision: '불량을 계속 만드는 설비부터 막습니다. 노즐 #7 교체를 먼저 요청하고, 정비하는 동안 미판정 6건을 판정합니다. Zone 8 점검은 이번 교대 일정에 넣습니다.',
            tips: [
              'INFO 등급(스퀴지 수명 85%)은 알림 종에 뜨지 않고 3.4 PdM 화면에만 있습니다.',
              '정비를 마치면 알림 종 숫자가 줄어듭니다(PB4-04·PB4-05).',
            ],
          },
          {
            id: 'PB4-02',
            question: '설비 건전도를 보고 이번 교대에 생산을 그대로 돌려도 되나?',
            coverage: 'full',
            demo: EQUIP_DEMO('처음 설비 상태'),
            path: [{ label: '3.4 PdM', route: '/analytics/pdm' }],
            setup: '3.4 PdM 오른쪽 위 "전체 설비 건전도"는 노즐 12개, 오븐 Zone 10개, 스퀴지 1개, 모두 23대 가운데 정상인 설비 비율입니다.',
            steps: [
              '3.4 PdM을 열어 전체 설비 건전도의 비율·대수·판정 문구를 봅니다.',
              'Mounter Nozzles, Reflow Oven, SPI Squeegee 탭에서 정상이 아닌 설비를 찾습니다.',
              '판정 문구가 "즉시 정비 필요"인 이유(교체 요망 노즐 또는 CRITICAL 경보)를 확인합니다.',
            ],
            figures: { pct: '78.3', normal: '18', total: '23', label: '즉시 정비 필요', abnormal: '노즐 #4·#7·#11, Zone 8, 스퀴지' },
            result: '정상 설비는 23대 중 18대, 78.3%이고 판정은 "즉시 정비 필요"입니다. 정상이 아닌 설비는 노즐 #4·#7·#11, Zone 8, 스퀴지 5대입니다.',
            meaning: '예전 화면은 설비 상태와 상관없이 "91.4점 정상 가동"으로 고정돼 있었습니다. 지금은 실제 설비 상태로 계산하고, 교체 요망 설비나 CRITICAL 경보가 하나라도 있으면 "즉시 정비 필요"로 표시합니다.',
            decision: '"즉시 정비 필요"이면 생산은 돌리되 교체 요망 설비(노즐 #7)를 먼저 정비합니다. 판정 문구가 "주의"로 바뀌면 남은 주의 설비는 정기 정비에 넣습니다.',
            tips: [
              '비율이 같아도 어떤 설비가 빠졌는지가 중요합니다. 판정 문구를 먼저 봅니다.',
              '정비를 할 때마다 비율과 판정 문구가 바로 바뀝니다.',
            ],
          },
        ],
      },
      {
        id: 'pb4-ch2',
        title: '2장. 정비하고 기록하기 (Maintenance)',
        intro: '세척과 교체를 구분하고, 정비 결과가 다른 화면에도 반영되는지, 기록이 남는지 확인합니다.',
        scenarios: [
          {
            id: 'PB4-03',
            question: '노즐 #4·#11이 "주의"다. 세척으로 되나, 교체해야 하나?',
            coverage: 'full',
            demo: EQUIP_DEMO('처음 설비 상태'),
            path: [{ label: '3.4 PdM · Mounter Nozzles', route: '/analytics/pdm' }],
            setup: '노즐 상태는 마모와 진공으로 정합니다. 마모 90% 이상 또는 진공 80% 미만이면 교체 요망, 마모 70% 이상 또는 진공 88% 미만이면 주의입니다.',
            steps: [
              'Mounter Nozzles 탭에서 노즐 #4의 진공·마모·남은 수명을 봅니다.',
              '노즐 #4 카드의 "세척"을 누르고, 바뀐 진공 압력과 상태를 봅니다.',
              '노즐 #11과 #7도 세척해 보고, 상태가 어떻게 남는지 비교합니다.',
            ],
            figures: { n4Vac: '85.3', n4Wear: '78', n4Rul: '48', n4AfterKPa: '-87.6', n4AfterVac: '92.2', n11AfterVac: '92.8', n11Rul: '64', n7AfterStatus: '교체 요망' },
            result: '노즐 #4는 진공 85.3%, 마모 78%, 남은 수명 48h입니다. 세척하면 진공이 -87.6 kPa(92.2%)로 회복되고 자재 낙하가 0회가 되지만, 마모 78%라 상태는 "주의"로 남습니다. #11도 세척 후 92.8%, 주의입니다. #7은 세척해도 "교체 요망"입니다.',
            meaning: '세척은 막힘만 풀고, 닳은 노즐 끝은 되돌리지 못합니다. 그래서 세척 뒤에도 마모와 남은 수명은 그대로입니다.',
            decision: '이번 교대에는 #4·#11을 세척해 자재 낙하를 멈추고, 교체는 남은 수명(48h·64h) 안의 정기 정비에 예약합니다. #7은 바로 교체합니다.',
            tips: [
              '세척·교체는 정비 이력에 시각과 전후 값이 남습니다(PB4-06).',
              '세척 뒤에도 자재 낙하가 다시 늘면 진공 라인이나 필터를 봅니다.',
            ],
          },
          {
            id: 'PB4-04',
            question: '노즐 #7을 교체했다. 알림 종과 Closed-Loop에서도 경보가 사라지나?',
            coverage: 'full',
            demo: EQUIP_DEMO('처음 설비 상태'),
            path: [
              { label: '3.4 PdM · Mounter Nozzles', route: '/analytics/pdm' },
              { label: 'Closed-Loop SMT', modal: 'closed-loop' },
            ],
            setup: '교체 전 알림 종은 3건, Closed-Loop의 "정비 먼저" 항목은 3건(노즐 #7, Zone 8, 스퀴지)입니다.',
            steps: [
              'Mounter Nozzles 탭에서 노즐 #7의 "교체"를 누릅니다.',
              'Overview 탭에서 노즐 #7 경보가 "해결됨"으로 바뀌었는지, 헤더 알림 종 숫자가 줄었는지 봅니다.',
              'Closed-Loop SMT를 열어 "정비 먼저" 항목에서 노즐 #7이 빠졌는지 봅니다.',
            ],
            figures: { bellBefore: '3', bellAfter: '2', maintBefore: '3', maintAfter: '2', rulAfter: '1000', pctAfter: '82.6', labelAfter: '주의' },
            result: '교체 후 노즐 #7은 마모 0%, 남은 수명 1,000h, 양호입니다. 경보는 "해결됨"이 되고, 알림 종은 3건에서 2건, Closed-Loop "정비 먼저"는 3건에서 2건으로 줄어듭니다. 설비 건전도는 82.6%, "주의"가 됩니다.',
            meaning: '정비 결과가 한곳에 저장돼 3.4 PdM, 알림 종, Closed-Loop, 교대 인계 요약이 같은 설비 상태를 봅니다. 예전에는 PdM 화면 안에서만 바뀌어, 교체 뒤에도 다른 화면에는 경보가 남았습니다.',
            decision: '교체 뒤 이 헤드로 실장한 첫 보드를 다시 검사해 부품 누락이 멈췄는지 확인한 뒤 정상 생산으로 돌립니다.',
            tips: ['"1-Click MES 정비 발령"은 정비 오더 표시만 바꿉니다. 경보를 닫는 것은 실제 정비(교체·점검 완료)입니다.'],
          },
          {
            id: 'PB4-05',
            question: '리플로우 Zone 8 점검을 마쳤다. 오븐 상태를 어떻게 되돌리고 기록하나?',
            coverage: 'full',
            demo: EQUIP_DEMO('처음 설비 상태'),
            path: [
              { label: '3.4 PdM · Reflow Oven', route: '/analytics/pdm' },
              { label: 'Closed-Loop SMT', modal: 'closed-loop' },
            ],
            setup: 'Zone 8은 설정 250°C, 실제 246.8°C(-3.2°C), 팬 진동 4.8 mm/s로 DEGRADED입니다. 다른 Zone의 진동은 0.8~1.8 mm/s입니다.',
            steps: [
              'Reflow Oven 탭에서 Zone 8 카드의 값을 봅니다.',
              '히터·팬 점검을 마친 뒤 Zone 8 카드의 "점검 완료 기록"을 누르고, 다시 잰 실제 온도·팬 진동·히터 전류·팬 rpm을 넣어 "기록"을 누릅니다(미리 넣은 값은 예시: 249.6°C, 1.2 mm/s, 29.0 A, 2,880 rpm).',
              '알림 종과 Closed-Loop에서 Zone 8이 빠졌는지, 설비 건전도 판정이 바뀌었는지 봅니다.',
            ],
            figures: { actualAfter: '249.6', deltaAfter: '-0.4', vibrationAfter: '1.2', vibrationStillBad: '3.5', bellAfter: '2', maintAfter: '2', labelAfter: '즉시 정비 필요' },
            result: '점검 완료를 기록하면 Zone 8은 실제 249.6°C(-0.4°C), 진동 1.2 mm/s, OPTIMAL이 됩니다. 알림 종은 3건에서 2건, Closed-Loop "정비 먼저"는 3건에서 2건이 됩니다. 노즐 #7이 그대로라 설비 건전도 판정은 "즉시 정비 필요"로 남습니다.',
            meaning: '설정값을 올리는 대신 히터·팬을 점검해야 Zone 8이 정상으로 돌아옵니다(PB3-05). 점검 완료 기록은 그 결과를 다른 화면과 정비 이력에 남기는 단계입니다.',
            decision: '점검 완료를 기록한 뒤 오븐 프로파일러로 Zone 8 피크 온도를 다시 재고, 툼스톤 보정값(Closed-Loop의 소크 Zone 보정)을 보낼지는 그다음에 정합니다.',
            tips: [
              '점검 완료 버튼은 DEGRADED인 Zone에만 보입니다.',
              '다시 잰 값이 아직 기준 밖이면(설정과 2°C 넘게 차이, 또는 진동 3 mm/s 초과, 예: 진동 3.5 mm/s) Zone은 DEGRADED로 남고 경보도 열린 채 "점검 기록 · 재점검 필요"로 이력에 남습니다.',
            ],
          },
          {
            id: 'PB4-06',
            question: '정비 기록이 새로고침이나 교대가 바뀐 뒤, 다른 PC에서도 남나?',
            coverage: 'partial',
            coverageNote: '설비 상태와 정비 이력은 서버 메모리에 공유됩니다. 서버가 다시 시작되면 먼저 연결한 브라우저의 저장본으로 되살리고, MES 정비 이력 연동은 없습니다.',
            demo: EQUIP_DEMO('처음 설비 상태'),
            path: [{ label: '3.4 PdM · Overview', route: '/analytics/pdm' }],
            setup: '3.4 PdM Overview 아래 "정비 이력"에 세척·교체·점검 완료·스퀴지 교정이 최신순으로 쌓입니다.',
            steps: [
              '노즐 #7을 교체하고 Zone 8 점검 완료를 기록합니다.',
              'Overview의 정비 이력에서 시각·대상·작업·전후 값을 봅니다.',
              '새로고침한 뒤에도 이력과 설비 상태가 그대로인지 봅니다.',
              '다른 PC나 다른 브라우저에서 3.4 PdM을 열어 같은 이력이 보이는지, 정비 이력 위에 "서버 공유" 표시가 있는지 봅니다.',
            ],
            figures: { entries: '2', fields: '시각·대상·작업·전·후' },
            result: '정비 이력에 2건이 시각·대상·작업·전후 값과 함께 남고, 새로고침해도 유지됩니다. 같은 서버를 쓰는 다른 PC에서도 15초 안에(창으로 돌아오면 바로) 같은 설비 상태와 이력 2건이 보입니다.',
            meaning: '정비 전후 값이 함께 남아, 다음 교대가 다른 PC에서도 "무엇을 했고 얼마나 좋아졌는지"를 다시 묻지 않아도 됩니다. 서버가 작업 단위로 받아 적용하므로 두 PC가 번갈아 정비해도 기록이 서로 덮어쓰이지 않습니다.',
            decision: '교대 인계 때 이력을 교대 인계 요약으로 넘깁니다(PB4-08). 공식 정비 기록으로 남겨야 하면 MES 정비 이력 연동을 따로 검토합니다.',
            tips: [
              'Playbook-04 데모 열기와 Reset Demo Data는 같은 서버를 쓰는 모든 PC의 설비 상태와 정비 이력을 처음으로 되돌립니다.',
              '정비 이력 위 표시가 "이 브라우저에만 저장"이면 서버에 연결되지 않은 것입니다(GitHub Pages 정적 미리보기 등).',
            ],
          },
        ],
      },
      {
        id: 'pb4-ch3',
        title: '3장. 교대 마감과 인계 (Handover)',
        intro: '교대를 마치며 검사 이력을 넘기고, 다음 교대가 이어받을 일을 한 장으로 정리합니다.',
        scenarios: [
          {
            id: 'PB4-07',
            question: '이번 교대 검사 이력을 MES 담당에게 CSV로 넘길 수 있나?',
            coverage: 'partial',
            coverageNote: '지금 보드 외의 이전 이력 5건은 데모 고정 데이터이고, MES 서버로 보내는 연동은 없습니다(CSV 내려받기만).',
            demo: EQUIP_DEMO('ECU 보드 + MES 이력'),
            path: [{ label: '3D 검사 캔버스 · MES Audit', route: '/inspection' }],
            setup: 'MES Audit 탭은 지금 보드를 맨 위에, 같은 모델의 이전 이력을 그 아래에 보여 줍니다.',
            steps: [
              '3D 검사 캔버스 오른쪽 패널에서 MES Audit 탭을 엽니다.',
              'ALL과 FAIL 필터를 바꿔 가며 줄 수를 봅니다.',
              'Export MES CSV를 눌러 지금 보이는 줄을 내려받습니다.',
            ],
            figures: { rows: '6', failRows: '2', columns: '11', currentStatus: 'FAIL', currentDefects: '6' },
            result: 'ECU 보드는 지금 보드(FAIL, 결함 6건)와 같은 모델 이력 5건, 모두 6줄입니다. FAIL 필터를 켜면 2줄이 남고, Export MES CSV는 지금 보이는 줄만 11개 열로 내려받습니다.',
            meaning: 'CSV는 화면 필터를 그대로 따르므로, 내려받기 전에 필터를 확인해야 빠지는 줄이 없습니다.',
            decision: '교대 마감 때 ALL로 내려받아 MES 담당에게 넘기고, 불량 보고용은 FAIL 필터로 따로 내려받습니다.',
            tips: ['판정을 마치면 지금 보드 줄의 상태와 결함 수도 바뀝니다.'],
          },
          {
            id: 'PB4-08',
            question: '다음 교대에 무엇을 넘기나? 인계 요약을 한 번에 만들 수 있나?',
            coverage: 'full',
            demo: EQUIP_DEMO('처음 설비 상태'),
            path: [
              { label: '설정 메뉴 · 교대 인계 요약', modal: 'shift-handover' },
              { label: '3.4 PdM', route: '/analytics/pdm' },
            ],
            setup: '헤더 톱니(설정) 메뉴의 "교대 인계 요약"은 지금 보드 판정, 열린 설비 경보, 이번 정비, 다음 교대 할 일을 한 장에 모읍니다.',
            steps: [
              '데모를 연 뒤 설정 메뉴에서 교대 인계 요약을 열어 할 일 수와 설비 건전도를 봅니다.',
              '3.4 PdM에서 노즐 #7을 교체하고 Zone 8 점검 완료를 기록합니다.',
              '교대 인계 요약을 다시 열어 바뀐 내용을 보고, "텍스트 복사"로 인계 노트에 붙입니다.',
            ],
            figures: { todoBefore: '5', alertsBefore: '2', pctBefore: '78.3', todoAfter: '3', alertsAfter: '0', pctAfter: '87.0', maintenance: '2' },
            result: '처음에는 보드 FAIL(남은 결함 6/6건), 설비 78.3% "즉시 정비 필요", 열린 경보 2건, 할 일 5건입니다. 노즐 #7 교체와 Zone 8 점검 뒤에는 경보 0건, 정비 2건, 설비 87.0%, 할 일 3건(미판정 6건 판정, 노즐 #4·#11 교체 예약, 스퀴지 교정)이 됩니다.',
            meaning: '인계 요약은 보드 판정·설비 상태·정비 이력에서 바로 만들어, 누가 따로 적지 않아도 같은 내용이 다음 교대로 넘어갑니다.',
            decision: '"텍스트 복사"로 인계 노트나 메신저에 붙이고, [긴급] 표시 할 일이 남아 있으면 말로도 함께 넘깁니다.',
            tips: ['".txt 저장"으로 파일로도 남길 수 있습니다.', 'INFO 경보(스퀴지 수명)는 할 일에 넣지 않고, 스퀴지 압력 차가 기준을 넘을 때만 교정 할 일로 넣습니다.'],
          },
        ],
      },
    ],
  },
  {
    id: 'playbook-05',
    code: 'Playbook-05',
    title: '기준 변경과 품질 보고',
    summary:
      '고객이 판정 기준(IPC Class)을 바꿔 달라고 하거나, 가성불량을 줄이려 레시피 값을 풀거나, 공정 능력(Cpk)과 성적서를 보고해야 할 때 만나는 여덟 상황입니다. 기준을 바꾸기 전에 실제 불량이 그대로 잡히는지, 보고하는 숫자가 화면마다 같은지를 확인합니다.',
    audience: '품질 엔지니어, 공정 엔지니어, 고객 품질 담당(CQE), AOI 레시피 관리자',
    chapters: [
      {
        id: 'pb5-ch1',
        title: '1장. 판정 기준 바꾸기 (Change Control)',
        intro: '기준을 바꾸면 무엇이 같이 바뀌고 무엇은 그대로인지 먼저 봅니다. 바꾼 뒤에도 실제 불량이 잡혀야 합니다.',
        scenarios: [
          {
            id: 'PB5-01',
            question: '고객이 ECU 보드를 IPC Class 2로 낮춰도 되냐고 묻는다. 무엇이 바뀌나?',
            coverage: 'full',
            demo: ECU_DEMO('DEF-005', 'Q1 솔더 부족'),
            path: [
              { label: '3D 검사 캔버스 · 헤더 IPC Class', route: '/inspection' },
              { label: 'Triage · 3D Profiler', route: '/inspection' },
              { label: '공정 검사 성적서', modal: 'quality-certificate' },
            ],
            setup: '데모를 열면 ECU 보드의 Q1(솔더 부족, 측정 42 µm)이 선택됩니다. ECU 레시피의 판정 기준은 Class 3입니다.',
            steps: [
              '헤더 칩 옆 IPC Class가 Class 3인지 보고, 3D Profiler 탭에서 점선 "IPC Min"이 65µm인지 봅니다.',
              '헤더에서 Class 2를 고르고 3D Profiler의 IPC Min이 45µm로 바뀌는지 봅니다.',
              'Triage 결함 카드의 IPC Standard(Min Solder Height 75um, 레시피 값)는 그대로인지 봅니다.',
              '공정 검사 성적서를 열어 판정 기준과 맨 아래 품질 보증 표준이 Class 2로 바뀌었는지 봅니다.',
            ],
            figures: { before: 'Class 3', after: 'Class 2', minBefore: '65', minAfter: '45', q1: '42', recipeMin: '75' },
            result: 'Class 3에서 Class 2로 바꾸면 3D Profiler의 IPC 최소 필렛 선이 65 µm에서 45 µm로 내려가고, 판정 패널·성적서·MES 이력이 Class 2로 바뀝니다. 결함 카드의 레시피 기준(최소 75 µm)은 그대로이고, Q1(42 µm)은 두 기준 모두 밑돌아 불량입니다.',
            meaning: 'Class는 이 모델 레시피에 저장되므로 다른 모델(IOT는 Class 2)에는 영향이 없습니다. Class를 낮춰도 레시피 임계값은 따로 바꿔야 합니다. 레시피(75 µm)가 IPC Class 3 최소(65 µm)보다 엄격하게 잡혀 있습니다.',
            decision: '고객 서면 승인 없이는 Class를 낮추지 않습니다. 승인을 받더라도 Q1은 어느 기준으로도 불량이므로 리워크합니다. 확인을 마쳤으면 Class 3으로 되돌립니다.',
            tips: [
              'Class 1·2·3은 헤더와 레시피 편집기에서 같은 값입니다. 헤더에서 바꾸면 바로 저장되고, 레시피 편집기에서 바꾸면 Save 때 저장됩니다.',
              '차량 전장(ECU)은 보통 Class 3 이상을 계약 조건으로 둡니다.',
            ],
          },
          {
            id: 'PB5-02',
            question: 'Auto-Tune 추천값을 레시피에 적용하면 정확히 무엇이 바뀌나?',
            coverage: 'full',
            demo: { model: ECU, label: '처음 레시피', note: 'ECU-2026-AUTO · 레시피 Rev 3.4' },
            path: [
              { label: '3.3 Auto-Tune', route: '/analytics/autotune' },
              { label: '검사 레시피 편집기', route: '/recipe' },
            ],
            setup: '데모를 열면 ECU 레시피가 처음 값(Rev 3.4)으로 돌아가고 3.3 Auto-Tune 화면이 열립니다.',
            steps: [
              '추천 파라미터 표에서 항목마다 현재값과 추천값을 봅니다.',
              '"최적화 파라미터 레시피 즉시 적용"을 누르고 알림의 레시피 버전을 봅니다.',
              '검사 레시피 편집기를 열어 버전과 바뀐 임계값을 확인합니다.',
            ],
            figures: { from: 'Rev 3.4', to: 'Rev 3.4.1-AI-Optimized', solderMin: '75 → 68', bridge: '92 → 88', placement: '0.05 → 0.055', tombstone: '5 → 6' },
            result: '레시피가 Rev 3.4에서 Rev 3.4.1-AI-Optimized로 바뀌고, 솔더 최소 높이 75 → 68 µm, 브리지 임계 92 → 88, 위치 허용 0.05 → 0.055 mm, 툼스톤 최대 각 5° → 6°로 네 값이 함께 풀립니다.',
            meaning: '한 번 누르면 네 값이 같이 느슨해집니다. 가성불량은 줄지만, 값마다 놓치는 실제 불량이 없는지 따로 확인해야 합니다(PB5-03·PB5-04).',
            decision: '적용 전에 바뀌는 값을 기록해 두고, 적용 뒤 데모 결함(Q1·C34)이 여전히 불량으로 잡히는지 확인한 다음 라인에 배포합니다.',
            tips: [
              '되돌리려면 설정 메뉴의 Reset Demo Data를 씁니다(판정·설비 기록도 함께 처음으로 돌아갑니다).',
              '다른 라인 배포는 3.1 Fleet의 레시피 일괄 배포에서 같은 모델 라인에만 됩니다(PB2-06).',
            ],
          },
          {
            id: 'PB5-03',
            question: '솔더 최소 높이를 75 µm에서 68 µm로 내리면 Q1(42 µm)은 통과되나?',
            coverage: 'full',
            demo: ECU_DEMO('DEF-005', 'Q1 솔더 부족'),
            path: [
              { label: '3D 검사 캔버스 · Triage', route: '/inspection' },
              { label: '3.3 Auto-Tune', route: '/analytics/autotune' },
            ],
            setup: '데모를 열면 Q1(솔더 부족)이 선택됩니다. 결함 카드의 IPC Standard에 레시피 최소 높이가 나옵니다.',
            steps: [
              'Triage에서 Q1 카드의 Measured(42 µm)와 IPC Standard(Min Solder Height 75um, 레시피)를 봅니다.',
              '3.3 Auto-Tune에서 추천값을 적용합니다.',
              '3D 검사 캔버스로 돌아와 Q1 카드의 IPC Standard가 68um으로 바뀌었는지 봅니다.',
            ],
            figures: { measured: '42', before: '75', after: '68', gap: '26' },
            result: 'Q1 카드의 기준이 75 µm에서 68 µm로 바뀝니다. 측정값 42 µm는 새 기준보다도 26 µm 낮아 여전히 불량입니다.',
            meaning: '추천값은 경계 근처(68~75 µm)의 가성불량을 줄이려는 것이고, 크게 모자란 실제 솔더 부족은 그대로 잡습니다.',
            decision: '추천값 적용은 진행하되, Q1은 솔더 보충 리워크로 처리합니다.',
            tips: ['기준을 풀기 전후로 같은 결함의 카드 기준이 바뀌는지 보면 레시피가 실제로 적용됐는지 확인할 수 있습니다.'],
          },
          {
            id: 'PB5-04',
            question: '툼스톤 최대 각을 5°에서 6°로 풀면 C34(38.4°)를 놓치나?',
            coverage: 'full',
            demo: ECU_DEMO('DEF-002', 'C34 툼스톤'),
            path: [
              { label: '3D 검사 캔버스 · Triage', route: '/inspection' },
              { label: '3.3 Auto-Tune', route: '/analytics/autotune' },
            ],
            setup: '데모를 열면 C34(툼스톤)가 선택됩니다. 카드 기준은 레시피의 최대 들림 각입니다.',
            steps: [
              'Triage에서 C34 카드의 Measured(들림 각 38.4°)와 IPC Standard(Max Lift Angle 5.0 deg)를 봅니다.',
              '3.3 Auto-Tune에서 추천값을 적용합니다.',
              'C34 카드의 기준이 6.0 deg로 바뀌고 결함이 그대로인지 봅니다.',
            ],
            figures: { measured: '38.4', before: '5.0', after: '6.0' },
            result: '기준이 5.0°에서 6.0°로 바뀌어도 C34의 들림 각 38.4°는 기준의 6배가 넘어 여전히 불량입니다.',
            meaning: '추천 사유처럼 6° 미만의 작은 기울기는 그림자 왜곡과 구분이 어렵지만, 실제 툼스톤은 30° 이상이라 6° 기준에서도 잡힙니다.',
            decision: '툼스톤 기준 완화는 받아들이고, C34는 리플로 프로파일 점검(PB1-05)과 리워크로 처리합니다.',
            tips: ['성적서의 C34 규격 칸도 레시피 값을 따릅니다.'],
          },
        ],
      },
      {
        id: 'pb5-ch2',
        title: '2장. 공정 능력 보고 (Capability)',
        intro: 'Cpk는 고객이 가장 먼저 묻는 숫자입니다. 어느 항목이 모자라고, 왜 모자란지를 나눠서 봅니다.',
        scenarios: [
          {
            id: 'PB5-05',
            question: 'SPC 세 항목 중 Cpk 1.33에 못 미치는 것은 무엇인가?',
            coverage: 'full',
            demo: { model: ECU, label: 'Line 1 SPC', note: 'ECU-2026-AUTO · SMT Line 1 · 샘플 25개' },
            path: [{ label: 'SPC 품질 관리도', route: '/analytics/spc' }],
            setup: 'SPC 화면의 Process Capability(Cpk) 카드는 위쪽 버튼으로 고른 항목의 값입니다.',
            steps: [
              'X-Shift (mm)를 고르고 Cpk를 적습니다.',
              '3D Solder (um)를 고르고 Cpk를 적습니다.',
              'Theta (deg)를 고르고 Cpk를 적습니다.',
            ],
            figures: { shiftX: '0.84', solder: '1.03', theta: '1.58', target: '1.33' },
            result: 'X-Shift 0.84, 솔더 높이 1.03은 1.33에 못 미치고, 회전(Theta)은 1.58로 충족합니다.',
            meaning: '위치(X-Shift)와 솔더 높이 두 항목이 공정 능력 부족입니다. 둘 다 같은 시점(17:28, 샘플 19)에 크게 벗어난 점이 있습니다.',
            decision: '고객 보고에는 두 항목의 개선 계획을 함께 냅니다. X-Shift는 마운터 보정(PB3-03), 솔더 높이는 스텐실·스퀴지 점검(PB1-04)부터 합니다.',
            tips: ['Cpk 카드 아래 문구가 1.33 이상이면 "Capable Process", 미만이면 "Caution"으로 바뀝니다.'],
          },
          {
            id: 'PB5-06',
            question: 'X-Shift는 Cp 1.16인데 Cpk 0.84다. 치우침 문제인가, 산포 문제인가?',
            coverage: 'full',
            demo: { model: ECU, label: 'Line 1 SPC', note: 'ECU-2026-AUTO · SMT Line 1 · 샘플 25개' },
            path: [{ label: 'SPC 품질 관리도 · X-Shift', route: '/analytics/spc' }],
            setup: 'X-Shift 규격은 ±0.08 mm입니다. Cp는 산포만, Cpk는 산포와 중심 치우침을 함께 봅니다.',
            steps: [
              'X-Shift를 고르고 Cp와 Cpk를 봅니다.',
              '관리도에서 점들이 0보다 위쪽(+)에 몰려 있는지 봅니다.',
              '중심을 0으로 맞추면 Cpk가 Cp(1.16)까지 오른다는 점과, 그래도 1.33에 못 미친다는 점을 함께 적습니다.',
            ],
            figures: { cp: '1.16', cpk: '0.84', mean: '+0.023', sd: '0.023', limit: '±0.08' },
            result: '평균이 +0.023 mm로 치우쳐 Cpk가 0.84로 떨어졌습니다. 중심을 맞추면 1.16까지 오르지만 1.33에는 못 미쳐, 산포(표준편차 0.023 mm)도 줄여야 합니다.',
            meaning: '두 가지가 겹친 문제입니다. 치우침은 마운터 오프셋 보정으로 빨리 줄일 수 있고, 산포는 노즐·피더 상태를 봐야 합니다.',
            decision: '먼저 Closed-Loop으로 X 오프셋을 보정하고(PB3-03), 이어 노즐 정비 상태(3.4 PdM)를 확인합니다.',
            tips: ['Cp와 Cpk 차이가 크면 치우침, 둘 다 낮으면 산포 문제입니다.'],
          },
        ],
      },
      {
        id: 'pb5-ch3',
        title: '3장. 성적서와 고객 보고 (Report)',
        intro: '성적서는 지금 보드 판정과 SPC 값으로 만들어집니다. 무엇을 하면 바뀌고, 무엇을 같이 설명해야 하는지 봅니다.',
        scenarios: [
          {
            id: 'PB5-07',
            question: '성적서가 REJECTED다. 무엇을 하면 PASSED로 다시 발행되나?',
            coverage: 'full',
            demo: ECU_DEMO('DEF-001', 'U1 솔더 브리지'),
            path: [
              { label: '공정 검사 성적서', modal: 'quality-certificate' },
              { label: '3D 검사 캔버스 · Triage', route: '/inspection' },
            ],
            setup: '데모를 열면 ECU 보드의 결함 6건이 모두 미판정입니다.',
            steps: [
              '공정 검사 성적서를 열어 도장(REJECTED)과 비고의 미해결 결함 수를 봅니다.',
              'U1을 리워크 지시하고 나머지 5건을 판정한 뒤 성적서를 다시 엽니다(CONDITIONAL PASS).',
              'U1을 리워크 스테이션에서 수리 완료하거나 가성으로 처리한 뒤 다시 엽니다(PASSED & CERTIFIED).',
            ],
            figures: { open: '6', rejected: 'REJECTED', conditional: 'CONDITIONAL PASS', passed: 'PASSED & CERTIFIED' },
            result: '미해결 결함 6건이면 REJECTED, 리워크 지시만 남으면 CONDITIONAL PASS(리워크 완료 후 재발행), 모든 결함이 가성 또는 수리 완료면 PASSED & CERTIFIED입니다.',
            meaning: '성적서는 보드 판정을 그대로 따릅니다. 도장만 바꾸는 방법은 없고, 결함을 처리해야 바뀝니다.',
            decision: 'CONDITIONAL PASS 상태로는 출하하지 않고, 리워크와 재검사 PASS 뒤 다시 발행합니다.',
            tips: ['실불량 확정(CONFIRMED)이나 폐기(SCRAP)가 있으면 계속 REJECTED입니다.'],
          },
          {
            id: 'PB5-08',
            question: '성적서의 Cpk 0.84를 고객에게 그대로 보내도 되나?',
            coverage: 'partial',
            coverageNote: '성적서 Cpk는 X-Shift 한 항목 값입니다. 솔더 높이·회전 Cpk는 SPC 화면에서 따로 확인해야 합니다.',
            demo: { model: ECU, label: 'Line 1 성적서', note: 'ECU-2026-AUTO · SMT Line 1' },
            path: [
              { label: '공정 검사 성적서', modal: 'quality-certificate' },
              { label: 'SPC 품질 관리도', route: '/analytics/spc' },
              { label: '8D Quality Report', modal: 'report-8d' },
            ],
            setup: '성적서의 Six Sigma Cpk 칸은 SPC 화면 X-Shift Cpk와 같은 계산입니다.',
            steps: [
              '공정 검사 성적서에서 Cpk 칸(0.84)과 FPY를 봅니다.',
              'SPC 화면에서 X-Shift Cpk가 같은 0.84인지, 다른 항목은 얼마인지 봅니다(PB5-05).',
              '8D Quality Report로 원인과 개선 계획 초안을 만듭니다.',
            ],
            figures: { cpk: '0.84', target: '1.33', fpy: '98.65' },
            result: '성적서 Cpk 0.84는 SPC 화면 X-Shift 값과 같고, 기준 1.33에 못 미칩니다. 같은 라인 FPY는 98.65%입니다.',
            meaning: '불량률(FPY)이 높아 보여도 공정 능력이 모자라면 고객은 개선 계획을 요구합니다. 숫자만 보내면 신뢰를 잃기 쉽습니다.',
            decision: '성적서와 함께 Cpk 개선 계획(치우침 보정, 산포 원인)을 8D 형식으로 보냅니다. 개선 전까지는 전수 검사 유지를 제안합니다.',
            tips: ['성적서 하단의 품질 보증 표준은 모델 레시피의 IPC Class를 따릅니다(PB5-01).'],
          },
        ],
      },
    ],
  },
];

export const allScenarios = (): PlaybookScenario[] =>
  PLAYBOOKS.flatMap((pb) => pb.chapters.flatMap((ch) => ch.scenarios));
