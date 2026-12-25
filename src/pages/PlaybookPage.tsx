import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ChevronRight, PlayCircle, AlertTriangle } from 'lucide-react';
import { PLAYBOOKS, type PlaybookPathItem, type PlaybookScenario } from '../guides/playbooks';
import { SCREEN_GUIDES } from '../guides/screenGuides';

const GUIDE_TAB = 'screens';
import { useInspectionStore } from '../stores/useInspectionStore';
import { useModalStore } from '../stores/useModalStore';
import { useUIStore } from '../stores/useUIStore';
import { usePdMStore } from '../stores/usePdMStore';

const LAST_PLAYBOOK_KEY = 'aoi-pcba-last-playbook';

// easyDOE 플레이북 화면 구조: 플레이북 탭 → 개요·사례 바로가기 → 장별 사례 카드
export default function PlaybookPage() {
  const navigate = useNavigate();
  const isDark = useUIStore((s) => s.themeMode) === 'dark';
  const boards = useInspectionStore((s) => s.boards);
  const selectModel = useInspectionStore((s) => s.selectModel);
  const selectLine = useInspectionStore((s) => s.selectLine);
  const resetDemoData = useInspectionStore((s) => s.resetDemoData);
  const setSelectedDefect = useInspectionStore((s) => s.setSelectedDefect);
  const openModal = useModalStore((s) => s.open);

  const [playbookId, setPlaybookId] = useState<string>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LAST_PLAYBOOK_KEY) : null;
    return saved === GUIDE_TAB || PLAYBOOKS.some((p) => p.id === saved) ? (saved as string) : PLAYBOOKS[0].id;
  });
  useEffect(() => {
    localStorage.setItem(LAST_PLAYBOOK_KEY, playbookId);
  }, [playbookId]);

  const playbook = PLAYBOOKS.find((p) => p.id === playbookId) ?? PLAYBOOKS[0];
  const caseCount = (id: string) =>
    PLAYBOOKS.find((p) => p.id === id)!.chapters.reduce((n, ch) => n + ch.scenarios.length, 0);

  const goToLine = (lineId: string, model: string, route: string) =>
    navigate({ pathname: route, search: `?line=${lineId}&model=${model}` });

  /** 화면 경로 버튼: 페이지 이동 또는 창 열기 */
  const openPath = (item: PlaybookPathItem) => {
    if (item.route) {
      const { activeLineId, currentModelKey } = useInspectionStore.getState();
      goToLine(activeLineId, currentModelKey, item.route);
    }
    if (item.modal) openModal(item.modal);
  };

  /** 데모 열기: 보드를 처음 상태로 되돌리고 사례의 결함을 선택한 뒤 첫 화면으로 간다 */
  const openDemo = (s: PlaybookScenario) => {
    if (!s.demo) return;
    selectModel(s.demo.model);
    resetDemoData();
    // 설비 사례(Playbook-04)는 노즐·오븐·스퀴지 상태와 정비 이력도 처음으로 되돌린다
    if (s.demo.equipment) usePdMStore.getState().resetEquipment();
    const board = useInspectionStore.getState().boards[s.demo.model];
    selectLine(board.smtLine);
    if (s.demo.defectId) {
      const defect = board.defects.find((d) => d.id === s.demo!.defectId) ?? null;
      setSelectedDefect(defect);
    }
    const first = s.path.find((p) => p.route)?.route ?? '/inspection';
    goToLine(board.smtLine, s.demo.model, first);
  };

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const card = isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const muted = isDark ? 'text-slate-400' : 'text-slate-500';
  const panel = isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200';

  return (
    <div className={`h-full overflow-y-auto ${isDark ? 'bg-[#0f172a] text-slate-200' : 'bg-slate-50 text-slate-800'}`}>
      <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-5">
        {/* 머리 */}
        <header className={`rounded-xl border p-5 ${card}`}>
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-blue-500">
            <BookOpen className="w-4 h-4" /> PLAYBOOK
          </div>
          <h1 className="text-xl font-bold mt-1">현장 적용 플레이북</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            현장 질문 하나를 사례 하나로 정리했습니다. 데모 열기를 누르면 해당 보드와 결함이 선택된 화면으로 이동합니다.
          </p>
          <div role="tablist" className="flex flex-wrap gap-2 mt-4">
            {PLAYBOOKS.map((p) => (
              <button
                key={p.id}
                role="tab"
                aria-selected={p.id === playbookId}
                onClick={() => setPlaybookId(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  p.id === playbookId
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : isDark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p.code} · 사례 {caseCount(p.id)}건
              </button>
            ))}
            <button
              role="tab"
              aria-selected={playbookId === GUIDE_TAB}
              onClick={() => setPlaybookId(GUIDE_TAB)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                playbookId === GUIDE_TAB
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : isDark
                    ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'border-slate-300 text-slate-600 hover:bg-slate-100'
              }`}
            >
              화면 설명서 · {SCREEN_GUIDES.length}개
            </button>
          </div>
        </header>

        {playbookId === GUIDE_TAB ? (
          <section className="space-y-3">
            {(['검사·판정', '분석·개선', '도입·운영', '보고·추적'] as const).map((group) => (
              <div key={group} className="space-y-2">
                <h2 className={`text-sm font-bold ${muted}`}>{group}</h2>
                <div className="grid md:grid-cols-2 gap-3">
                  {SCREEN_GUIDES.filter((g) => g.group === group).map((g) => (
                    <article key={g.id} id={`guide-${g.id}`} className={`rounded-xl border p-4 ${card}`}>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold">{g.title}</h3>
                        <button
                          onClick={() => openPath(g.open)}
                          className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-blue-600 hover:bg-blue-500 text-white"
                        >
                          열기 <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="text-xs mt-1.5">{g.purpose}</p>
                      <ol className="list-decimal pl-4 mt-2 space-y-0.5 text-xs">
                        {g.steps.map((st, i) => (
                          <li key={i}>{st}</li>
                        ))}
                      </ol>
                      <p className={`text-[11px] mt-2 rounded-md border px-2 py-1.5 ${panel}`}>
                        <span className="font-semibold text-amber-500">볼 곳 </span>
                        {g.watch}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </section>
        ) : (
        <>
        {/* 개요 + 사례 바로가기 */}
        <section className={`rounded-xl border p-5 ${card}`}>
          <div className="text-xs font-mono text-blue-500">{playbook.code}</div>
          <h2 className="text-lg font-bold mt-0.5">{playbook.title}</h2>
          <p className="text-sm mt-2">{playbook.summary}</p>
          <p className={`text-xs mt-2 ${muted}`}>대상: {playbook.audience}</p>
          <p className={`text-xs mt-1 ${muted}`}>데모 데이터는 SMT 현장 경향을 따른 연습용 값입니다.</p>
          <div className="mt-4">
            <div className={`text-xs font-semibold mb-2 ${muted}`}>사례 바로가기</div>
            <ul className="grid sm:grid-cols-2 gap-1.5">
              {playbook.chapters.flatMap((ch) =>
                ch.scenarios.map((s) => (
                  <li key={s.id}>
                    <button
                      onClick={() => scrollTo(s.id)}
                      className={`w-full text-left text-xs px-2.5 py-1.5 rounded-md border flex items-start gap-2 ${panel} hover:border-blue-500`}
                    >
                      <span className="font-mono text-blue-500 shrink-0">{s.id}</span>
                      <span className="flex-1">{s.question}</span>
                      {s.coverage === 'partial' && <span className="text-amber-500 shrink-0">부분 가능</span>}
                    </button>
                  </li>
                )),
              )}
            </ul>
          </div>
        </section>

        {/* 장별 사례 */}
        {playbook.chapters.map((ch) => (
          <section key={ch.id} className="space-y-3">
            <div>
              <h3 className="text-base font-bold">{ch.title}</h3>
              <p className={`text-xs mt-0.5 ${muted}`}>{ch.intro}</p>
            </div>
            {ch.scenarios.map((s) => (
              <article key={s.id} id={s.id} className={`scroll-mt-4 rounded-xl border p-5 space-y-4 ${card}`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-blue-500">{s.id}</span>
                    {s.coverage === 'partial' && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500">부분 가능</span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold mt-1">{s.question}</h4>
                  {s.coverageNote && (
                    <p className="text-xs mt-1.5 flex gap-1.5 text-amber-500">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {s.coverageNote}
                    </p>
                  )}
                </div>

                <div>
                  <div className={`text-[11px] font-semibold mb-1.5 ${muted}`}>화면</div>
                  <div className="flex flex-wrap items-center gap-1">
                    {s.path.map((p, i) => (
                      <React.Fragment key={`${s.id}-${i}`}>
                        {i > 0 && <ChevronRight className={`w-3.5 h-3.5 ${muted}`} />}
                        <button
                          onClick={() => openPath(p)}
                          className={`text-xs px-2 py-1 rounded-md border hover:border-blue-500 ${panel}`}
                        >
                          {p.label}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className={`rounded-lg border p-3 ${panel}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className={`text-[11px] font-semibold ${muted}`}>테스트 데이터</div>
                    {s.demo && (
                      <button
                        onClick={() => openDemo(s)}
                        className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white"
                      >
                        <PlayCircle className="w-3.5 h-3.5" /> 데모 열기 · {s.demo.label}
                      </button>
                    )}
                  </div>
                  {s.demo && boards[s.demo.model] && <div className={`text-[11px] mt-1 ${muted}`}>{s.demo.note}</div>}
                  <p className="text-xs mt-2">{s.setup}</p>
                  <ol className="list-decimal pl-4 mt-2 space-y-1 text-xs">
                    {s.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>

                <dl className="grid gap-3 text-xs">
                  <div>
                    <dt className="font-semibold text-blue-500">결과</dt>
                    <dd className="mt-0.5">{s.result}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-blue-500">의미</dt>
                    <dd className="mt-0.5">{s.meaning}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-blue-500">의사결정</dt>
                    <dd className="mt-0.5">{s.decision}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-blue-500">현장 착안점</dt>
                    <dd>
                      <ul className="list-disc pl-4 mt-0.5 space-y-0.5">
                        {s.tips.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </section>
        ))}
        </>
        )}
      </div>
    </div>
  );
}
