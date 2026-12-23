# AOI-PCBA E2E 시나리오 북 · 1차 점검 결과

- 점검일: 2026-12-23 (기준 커밋 `bd2f33f`)
- 절차: `.agents/skills/e2e-playbook` (범용) + `references/aoi-pcba.md` (이 프로젝트 기준)
- 방법: 코드 흐름 추적 + 판정 로직 단위 테스트 + CI(타입체크·빌드).
  이번 점검 환경에서는 운영 주소(AI Studio)에 접속할 수 없고 패키지 설치 전이라, 브라우저로 화면을 직접 누르지 못했다.
  그래서 상태를 아래처럼 구분한다.
  - **코드 확인**: 코드로 흐름을 끝까지 따라가 확인함(실행은 안 함)
  - **수정됨**: 이번 PR에서 고치고 테스트로 고정함
  - **미확인**: 브라우저·서버 실행이 있어야 확인 가능

## 1. 점검 보고서

| ID | 분류 | 화면·경로 | 현상 | 근거 | 조치 |
|---|---|---|---|---|---|
| I1 | 즉시 | /inspection → 결함 판정 → 리워크 지시 | 결함을 모두 "리워크 지시"로 보내면 수리 전인데도 보드가 PASS로 바뀐다. 폐기(SCRAPPED)도 PASS로 센다. | 코드 근거: `useInspectionStore.ts` 이전 215줄(미판정·실불량만 FAIL) | **수정됨**: `src/lib/boards.ts` `boardStatusFromDefects` (리워크 대기 → WARNING, 폐기 → FAIL), 테스트 4건 |
| I2 | 즉시 | 상단 PCB 선택 | 목록의 IOT-GATEWAY-V3, POWER-SUPPLY-MOD는 데모 데이터에 없는 모델이다. 고르면 ECU 보드로 되돌아가, 부품 누락(C02)·리드 들뜸이 있는 IOT-5G-COMM과 무결함 PWR-INV-V2 보드를 화면에서 열 수 없다. CAD·스마트폰으로 가져온 보드도 목록에 안 나온다. | 코드 근거: `Header.tsx` 177~179줄 하드코딩, `useInspectionStore.getCurrentBoard` 폴백 | **수정됨**: 목록을 스토어 보드에서 만든다(`boardOptions`), 하드코딩 방지 테스트 |
| S1 | 단기 | AI 분석 패널 | Gemini 호출이 실패해도 미리 써 둔 진단문을 AI 결과처럼 보여 준다. 사용자는 AI가 실패한 줄 모른다. | 코드 근거: `AIIntelligencePanel.tsx` 77~80줄 | 제안: "AI 연결 실패 · 예시 진단" 표시 |
| S2 | 단기 | 결함 판정 → 학습 DB | 서버가 오류를 돌려줘도 "AI 학습 DB 자동 등록" 알림이 뜬다(`res.ok` 확인 없음). | 코드 근거: `useInspectionStore.ts` `fetch(...).then` | 제안: 응답 확인 후 알림 |
| S3 | 단기 | `/api/defect-db/record` | 판정 값(disposition)·결함 유형을 검증하지 않고 받는다. 학습 특징값(glareIndex 등)·신뢰도는 난수다. DB는 메모리에만 있어 재시작 시 사라진다. | 코드 근거: `server.ts` 248, 364~420줄 | 제안: 허용 값 검증(보안 규칙), 저장소 결정 필요 |
| S4 | 단기 | /inspection 스캔 | "스캔"은 진행 막대만 움직이고 결과(결함 목록)는 바뀌지 않는다. | 코드 근거: `useInspectionStore.triggerScan` | 제안: 데모용 다음 보드 불러오기 또는 "시뮬레이션" 표기 |
| S5 | 단기 | /analytics/spc | SPC 데모 데이터가 `Math.random()`으로 만들어져 열 때마다 Cpk가 달라진다. 관리한계(±0.06)는 데이터에서 계산하지 않은 고정값이다. | 코드 근거: `pcbData.ts` 651~668줄, `SPCDashboard.tsx` 40~54줄 | 제안: 고정 시드 데모 데이터(플레이북 수치 고정의 전제) |
| M1 | 중기 | 성적서·8D | 성적서 FPY 99.04%, Cpk 1.74는 고정값이라 현재 보드·SPC 화면과 연결되지 않는다. | 코드 근거: `certificateAndEnsembleData.ts` 22~23줄 | 제안: 현재 보드·SPC 계산값으로 채우기 |
| M2 | 중기 | 저장소 | 자동 검사(CI)가 없었다. | `.github` 없음 | **수정됨**: `.github/workflows/ci.yml` (설치·타입체크·테스트·빌드) |

## 2. 시나리오 북 (PCB 검사공정)

| ID | 영역 | 화면 경로 | 절차 | 데이터 | 기대 결과 | 상태 |
|---|---|---|---|---|---|---|
| T-01 | 보드 선택 | 상단 PCB 선택 | IOT-5G-COMM 선택 | SAMPLE_BOARDS | 결함 2건(C02 누락, U1 리드 들뜸) 표시 | 수정됨(I2) |
| T-02 | 극성 | /inspection → D2 | 결함 선택 → 3D·OCV 확인 → 실불량 확정 | ECU-2026-AUTO | 보드 FAIL 유지, 학습 DB 1건 추가 | 코드 확인 |
| T-03 | 부품 누락 | /inspection(IOT-5G-COMM) → C02 | C02 리워크 지시 → U1 리드 들뜸 가성 처리 | IOT-5G-COMM | U1이 미판정인 동안 FAIL, 가성 처리 후 WARNING(리워크 대기). 이전에는 PASS | 수정됨(I1) |
| T-04 | 솔더 브릿지 | /inspection → U1 | 3D 높이맵 켜기 → 핀 18·19 높이 184·180 µm 확인 → 리워크 | ECU U1 | 리워크 완료 후 해당 결함 REWORK_COMPLETED | 코드 확인 |
| T-05 | 툼스톤 | /inspection → C34 | AI 분석 → 8D 보고서 | ECU C34 | 8D 초안 생성 | 미확인(Gemini 키·서버 필요) |
| T-06 | 가성불량 | /inspection → 판정 패널 | MINOR 결함 일괄 가성 처리 | 판정 패널 | CRITICAL·MAJOR는 대상 아님 | 코드 확인(MINOR만 대상) |
| T-07 | 보드 합격 | /inspection | 모든 결함을 가성 또는 수리 완료로 | ECU | 보드 PASS | 수정됨(I1) |
| T-08 | 폐기 | (화면 버튼 없음) | SCRAPPED 판정 | — | 보드 FAIL | 수정됨(I1, 로직만) |
| T-09 | 레시피 | /recipe | IPC 등급·임계값 변경 → 저장 | INITIAL_RECIPES | 같은 모델 레시피에 반영 | 미확인 |
| T-10 | SPC | /analytics/spc | 관리도·Cpk 확인 | SPC_SAMPLE_SERIES | 다시 열어도 같은 Cpk | 미확인(S5: 현재는 달라짐) |
| T-11 | 오토튠 | /analytics/autotune | ROC 곡선 → 임계값 적용 | autotunePdmData | 레시피에 반영 | 미확인 |
| T-12 | 이상감지 | /analytics/anomaly | 골든 마스터 차분 → 이물 후보 | Anomaly 목업 | 차분 영역 표시 | 미확인 |
| T-13 | 예지보전 | /analytics/pdm | 노즐 진공·잔여 수명 | PdM 목업 | 경고 노즐 표시 | 미확인 |
| T-14 | 관제 | /analytics/fleet | 라인별 OEE·FPY | INITIAL_SMT_LINES | 라인 4개 표시 | 미확인 |
| T-15 | 앙상블 | /analytics/ensemble | 조명 가중치 조절 | 앙상블 목업 | 융합 결과 갱신 | 미확인 |
| T-16 | CAD 가져오기 | 사이드바 → Gerber/BOM | XY CSV 가져오기 | 샘플 CSV | 새 보드가 PCB 선택 목록에 추가 | 수정됨(I2, 목록 반영) · 화면 미확인 |
| T-17 | 성적서 | 사이드바 → 성적서 | 판정 완료 보드로 발행 | ECU | 현재 보드 수치 반영 | 미확인(M1: 고정값) |
| T-18 | 학습 DB | 사이드바 → 결함 학습 DB | 판정 후 목록·내보내기 | `/api/defect-db/*` | 판정 건 표시 | 미확인(서버 필요) |

## 3. 다음 단계 (스킬 4~7단계)
1. 데모 데이터 고정(S5) → 플레이북 수치 재현 테스트의 전제.
2. Playbook-01 "SMT 라인 AOI 현장 사례" 7건(`references/aoi-pcba.md` 4절)과 화면별 사용설명서, 상단 메뉴 연결.
3. 브라우저 E2E: 패키지 설치 승인 후 로컬 실행 또는 배포 주소에서 T-05, T-09~T-18 확인.
