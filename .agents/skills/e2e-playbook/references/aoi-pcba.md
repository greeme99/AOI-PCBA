# AOI-PCBA 적용 프로필

e2e-playbook 범용 절차를 AOI-PCBA(PCB 실장 후 자동 광학 검사 공정) 앱에 쓸 때의 기준이다.
범용 절차(`phases.md`, `checklist.md`)는 그대로 두고, 이 파일이 화면·데이터·현장 기준을 덧붙인다.

## 1. 앱 구조 (2026-12-23 기준, 커밋 bd2f33f)
- 프론트: React 19 + Vite + Zustand. 화면 데이터는 `src/mock/*.ts` 목업이다(실제 검사 장비·MES 연결 없음).
- 백엔드: `server.ts`(Express). Gemini 분석 3개 API + 결함 학습 DB 4개 API. 학습 DB는 메모리에만 있어 서버를 다시 켜면 지워진다.
- 표준 명령: `npm ci` → `npm run lint`(tsc) → `npm test`(node:test) → `npm run build`. CI는 `.github/workflows/ci.yml`.
- 배포: README의 AI Studio(Cloud Run) 주소. `render.yaml`은 있지만 Render 서비스는 아직 없다.

### 라우트 (`src/routes/AppRouter.tsx`)
| 라우트 | 화면 | 진입점 |
|---|---|---|
| `/inspection` | 3D 검사 스튜디오 + 결함 판정 패널 | 사이드바, 기본 화면 |
| `/recipe` | 검사 레시피(임계값·IPC 등급·조명) | 사이드바 |
| `/analytics/spc` | SPC 관리도·Cpk·파레토 | 사이드바, 분석 탭 |
| `/analytics/fleet` | 다중 라인 관제(OEE·FPY) | 사이드바, 분석 탭 |
| `/analytics/anomaly` | 골든 마스터 차분 이상감지 | 분석 탭 |
| `/analytics/autotune` | 임계값 자동 튜닝(ROC) | 분석 탭 |
| `/analytics/pdm` | 설비 예지보전 | 분석 탭 |
| `/analytics/ensemble` | 다각도·조명 골든 샘플 앙상블 | 분석 탭 |

### 모달 (`src/stores/useModalStore.ts`, 라우트 없음)
component-inspector(부품 확대), gerber-bom(CAD·BOM 가져오기), report-8d(8D 보고서), rework-station(리워크),
auto-teaching(피듀셜 자동 티칭), smartphone-camera(스마트폰 카메라), closed-loop(설비 보정 피드백),
defect-learning(결함 학습 DB), quality-certificate(검사 성적서).
모달은 URL이 없으므로 플레이북 메뉴 경로의 마지막 단계는 "라우트 + 여는 버튼 이름"으로 적는다.

### 데모 보드 (`src/mock/pcbData.ts` SAMPLE_BOARDS)
| 모델 | 초기 상태 | 결함 |
|---|---|---|
| ECU-2026-AUTO | FAIL | U1 솔더 브릿지, C34 툼스톤, D2 극성 반전, R12 위치 틀어짐, Q1 납 부족 |
| IOT-5G-COMM | WARNING | C02 부품 누락, U1 리드 들뜸 |
| PWR-INV-V2 | PASS | 없음 |

## 2. PCB 검사공정 시나리오 축
시나리오는 "검출 → 판정 → 조치 → 기록" 한 바퀴를 단위로 만든다.

| 축 | 볼 것 | 근거 화면·코드 |
|---|---|---|
| 결함 유형 | 부품 누락, 극성 반전, 솔더 브릿지, 툼스톤, 위치 틀어짐, 납 부족/과다, 리드 들뜸, 솔더볼, 이물 | `DefectType` (`src/types/aoi.ts`) |
| 판정 | 실불량 확정 / 가성불량(False Call) / 리워크 지시 / 폐기 | DefectReviewPanel |
| 보드 상태 | 미판정·실불량·폐기 → FAIL, 리워크 대기 → WARNING, 전부 가성 또는 수리 완료 → PASS | `src/lib/boards.ts` |
| IPC 등급 | Class 1·2·3에 따라 같은 측정값의 합격 여부가 달라지는지 | RecipeEditor, Header |
| 조치 루프 | 리워크 완료 → 보드 재판정 → 성적서 수치 반영 | rework-station, quality-certificate |
| 학습 | 가성불량 판정이 학습 DB에 쌓이는지, 자동 일괄 판정이 사람 판정과 구분되는지 | `/api/defect-db/*` |
| 공정 피드백 | 브릿지·납 부족 → 스텐실·스퀴지, 위치 틀어짐 → 마운터 노즐 | closed-loop, SPC |
| 추적성 | 바코드·로트·라인·작업자 ID가 판정 기록에 남는지 | MESTraceabilityLog |

## 3. 추가 체크리스트 (범용 `checklist.md`에 더해)
- [ ] 미판정(PENDING) 결함이 남은 보드는 PASS로 바뀌지 않는다.
- [ ] 폐기(SCRAPPED) 보드는 PASS로 세지 않는다. 리워크 대기(REWORK_SENT)는 수리 완료 전까지 PASS가 아니다.
- [ ] 가성불량 처리에는 판정자와 사유가 남는다. 자동 일괄 처리는 사람 판정과 구분된다.
- [ ] 위험도 CRITICAL 결함은 자동 일괄 통과 대상이 아니다.
- [ ] 화면 수치(FPY, Cpk, DPMO)는 같은 데이터로 다시 열어도 같다(난수 없는 고정 데모 데이터).
- [ ] 성적서·8D 보고서의 수치가 현재 보드·SPC 화면 수치와 같다.
- [ ] Gemini 키가 없을 때 AI 기능이 한국어 안내와 함께 멈추고, 나머지 흐름은 막히지 않는다.
- [ ] 결함 학습 DB API는 허용된 판정 값만 받는다(입력 검증, 보안 규칙 `.agents/rules/security.md`).

## 4. 플레이북 후보 (Playbook-01: SMT 라인 AOI 현장 사례)
결과 수치는 데모 보드·SPC 데이터를 코드로 다시 계산해 테스트로 고정한 뒤에 쓴다.

| ID | 현장 질문 | 화면 | 데이터 |
|---|---|---|---|
| A-1 | 극성 다이오드가 뒤집혀 실장됐다. 리워크인가 폐기인가? | /inspection → D2 → 리워크 지시 → 리워크 스테이션 | ECU-2026-AUTO D2 |
| A-2 | 부품 누락(C02)이 나왔다. 피더 문제인가 노즐 문제인가? | /inspection(IOT-5G-COMM) → 판정 → /analytics/pdm | IOT-5G-COMM C02 |
| A-3 | 미세 피치 QFP 솔더 브릿지가 반복된다. 스텐실을 볼까 스퀴지를 볼까? | /inspection U1 → 3D 높이맵 → closed-loop | ECU U1, SPC 높이 |
| A-4 | 0402 툼스톤이 늘었다. 리플로 프로파일 문제인가? | /inspection C34 → 8D 보고서 | ECU C34 |
| A-5 | 가성불량이 너무 많아 작업자가 지친다. 임계값을 얼마나 풀 수 있나? | /analytics/autotune → /recipe | 오토튠 ROC 데이터 |
| A-6 | 출하 전 검사 성적서에 무엇이 들어가야 하나? | /inspection → 성적서 | 판정 완료 보드 |
| A-7 | 위치 틀어짐(R12)이 관리한계를 넘는 시점은? | /analytics/spc | SPC 시리즈 |

참고 자료(조사 대상): IPC-A-610(전자 조립품 합격 기준), IPC-7711/7721(리워크·수리), IPC-CFX(설비 간 메시지 표준),
SMT 장비사 AOI 적용 사례. 표준 원문은 유료이므로 조항 번호와 요지만 인용한다.

## 5. 화면 자동 테스트 (Playwright, Dec 25)
- 실행: `npm run build && npm run e2e` (빌드한 서버를 3100번에 띄움). 운영 확인은 `BASE_URL=https://aoi-pcba-intelligence.onrender.com npm run e2e:smoke`(읽기만 함).
- CI: `.github/workflows/e2e.yml`. PR마다 전체, main 병합 뒤에는 Render가 새 커밋(`/api/health`의 `commit`)을 올리면 `@smoke`.
- 설비 정비 상태는 서버 한 곳에 공유되므로 테스트는 `workers: 1`, 매번 `/api/pdm/action {type:'reset'}`으로 시작한다. 운영 스모크는 상태를 바꾸지 않는다.
- 새 플레이북을 넣으면: 수치는 `tests/playbooks.test.ts`에서 다시 계산하고, 화면 수치는 `e2e/playbookNN.spec.ts`에서 확인한다. 데모 열기는 `e2e/playbooks.spec.ts`가 모든 사례를 자동으로 돈다.
- 셀렉터: `#board-status-badge[data-status]`, `[data-testid=defect-<RefDes>][data-review-status]`, `nozzle-card-N`, `zone-card-N`, `#spc-cpk-value`, `#header-ipc-class`, `#recipe-ipc-class`.
