import React, { useState } from 'react';
import {
  Wrench,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Flame,
  Layers,
  RefreshCw,
  Send,
  ShieldAlert,
  Sliders,
  Sparkles,
  Zap,
  TrendingDown,
  FileSpreadsheet,
  Check,
} from 'lucide-react';
import { ThemeMode, SMTLineStatus } from '../../types/aoi';
import { usePdMStore } from '../../stores/usePdMStore';
import { defaultZoneMeasurement, equipmentHealth, isAlertOpen, nozzleStatusLabel, vacuumPct, type ZoneMeasurement } from '../../lib/pdm';
import { ZONE_MEASURE_RANGE } from '../../lib/pdmShared';

interface PredictiveMaintenanceDashboardProps {
  activeLine: SMTLineStatus;
  themeMode?: ThemeMode;
}

const MEASURE_LABEL: Record<keyof ZoneMeasurement, string> = {
  actualTempC: '실제 온도 °C',
  vibrationMmPerSec: '팬 진동 mm/s',
  heaterCurrentAmps: '히터 전류 A',
  fanRpm: '팬 rpm',
};

export const PredictiveMaintenanceDashboard: React.FC<PredictiveMaintenanceDashboardProps> = ({
  activeLine,
  themeMode = 'dark',
}) => {
  const isDark = themeMode === 'dark';

  // 설비 상태와 정비 이력은 usePdMStore에 둔다(헤더 알림 종·Closed-Loop·교대 인계 요약이 같은 값을 읽는다)
  const nozzles = usePdMStore((s) => s.nozzles);
  const squeegee = usePdMStore((s) => s.squeegee);
  const reflowZones = usePdMStore((s) => s.zones);
  const alerts = usePdMStore((s) => s.alerts);
  const maintenanceLog = usePdMStore((s) => s.log);
  const syncStatus = usePdMStore((s) => s.sync);
  const syncedAt = usePdMStore((s) => s.syncedAt);
  const cleanNozzleAction = usePdMStore((s) => s.cleanNozzle);
  const replaceNozzleAction = usePdMStore((s) => s.replaceNozzle);
  const serviceZoneAction = usePdMStore((s) => s.serviceZone);
  const calibrateSqueegeeAction = usePdMStore((s) => s.calibrateSqueegee);
  const dispatchWorkOrder = usePdMStore((s) => s.dispatchWorkOrder);
  const [activePdMTab, setActivePdMTab] = useState<'overview' | 'mounterNozzles' | 'spiSqueegee' | 'reflowOven'>('overview');
  // tone: 정비가 끝났으면 success, 정비했지만 아직 정상이 아니면(재점검·교체 예약 필요) warning
  const [actionToast, setActionToast] = useState<{ text: string; tone: 'success' | 'warning' } | null>(null);
  // 오븐 Zone 점검 뒤 다시 잰 값 입력(열린 Zone 번호와 입력 중인 값)
  const [measureZone, setMeasureZone] = useState<number | null>(null);
  const [measureDraft, setMeasureDraft] = useState<Record<keyof ZoneMeasurement, string>>({ actualTempC: '', vibrationMmPerSec: '', heaterCurrentAmps: '', fanRpm: '' });

  const equipment = { nozzles, zones: reflowZones, squeegee };
  const health = equipmentHealth(equipment, alerts);
  const openAlertList = alerts.filter((a) => isAlertOpen(a, equipment));
  const healthColor = health.label === '즉시 정비 필요' ? 'text-rose-400' : health.label === '주의' ? 'text-amber-400' : 'text-emerald-400';

  const showToast = (text: string, tone: 'success' | 'warning' = 'success') => {
    setActionToast({ text, tone });
    setTimeout(() => setActionToast(null), 6000);
  };

  // 세척: 막힘만 풀리고 마모는 그대로라, 마모가 큰 노즐은 주의·교체 상태가 남는다
  const handleCleanNozzle = (nozzleId: number) => {
    const n = cleanNozzleAction(nozzleId);
    if (!n) return;
    const tail = n.status === 'HEALTHY' ? '상태가 양호로 돌아왔습니다.' : `마모 ${n.wearPercentage}%라 상태는 ${nozzleStatusLabel(n.status)} 그대로입니다. 교체를 예약하세요.`;
    showToast(
      `노즐 #${nozzleId} 세척: 진공 ${n.currentVacuumKPa} kPa(${vacuumPct(n).toFixed(1)}%)로 회복, 자재 낙하 0회. ${tail}`,
      n.status === 'HEALTHY' ? 'success' : 'warning',
    );
  };

  const handleReplaceNozzle = (nozzleId: number) => {
    if (!replaceNozzleAction(nozzleId)) return;
    // 숫자 뒤 조사(을/를)가 번호마다 달라 조사 없이 쓴다
    showToast(`노즐 #${nozzleId} 교체 완료: 새 노즐(마모 0%)로 바꿨고, 이 노즐의 경보가 닫히고 정비 이력에 남았습니다.`);
  };

  const openMeasure = (zoneIndex: number) => {
    const z = reflowZones.find((x) => x.zoneIndex === zoneIndex);
    if (!z) return;
    const d = defaultZoneMeasurement(z);
    setMeasureDraft({
      actualTempC: String(d.actualTempC),
      vibrationMmPerSec: String(d.vibrationMmPerSec),
      heaterCurrentAmps: String(d.heaterCurrentAmps),
      fanRpm: String(d.fanRpm),
    });
    setMeasureZone(zoneIndex);
  };

  const measureError = (() => {
    for (const [k, [lo, hi]] of Object.entries(ZONE_MEASURE_RANGE) as [keyof ZoneMeasurement, [number, number]][]) {
      const raw = measureDraft[k].trim();
      const v = Number(raw);
      if (raw === '' || !Number.isFinite(v) || v < lo || v > hi) return `${MEASURE_LABEL[k]}는 ${lo}~${hi} 사이 숫자로 넣어 주세요.`;
    }
    return null;
  })();

  const handleServiceZone = (zoneIndex: number) => {
    if (measureError) return;
    const measured: ZoneMeasurement = {
      actualTempC: Number(measureDraft.actualTempC),
      vibrationMmPerSec: Number(measureDraft.vibrationMmPerSec),
      heaterCurrentAmps: Number(measureDraft.heaterCurrentAmps),
      fanRpm: Number(measureDraft.fanRpm),
    };
    const z = serviceZoneAction(zoneIndex, measured);
    if (!z) return;
    setMeasureZone(null);
    const sign = z.tempDeltaC > 0 ? '+' : '';
    showToast(
      z.status === 'OPTIMAL'
        ? `Zone ${zoneIndex} 점검 완료: 실제 ${z.actualTempC}°C(${sign}${z.tempDeltaC}°C), 진동 ${z.vibrationMmPerSec} mm/s로 정상(OPTIMAL)입니다. 경보가 닫히고 정비 이력에 남았습니다.`
        : `Zone ${zoneIndex} 점검 값 기록: 실제 ${z.actualTempC}°C(${sign}${z.tempDeltaC}°C), 진동 ${z.vibrationMmPerSec} mm/s라 아직 ${z.status}입니다. 경보는 열린 채로 두고 재점검이 필요하다고 남겼습니다.`,
      z.status === 'OPTIMAL' ? 'success' : 'warning',
    );
  };

  // Dispatch Work Order
  const handleDispatchWorkOrder = (alertId: string) => {
    dispatchWorkOrder(alertId);
    showToast(`설비 보전 작업지시서(Work Order)를 만들었습니다(데모: MES 전송은 연동되지 않음).`);
  };

  // Calibrate Squeegee
  const handleCalibrateSqueegee = () => {
    calibrateSqueegeeAction();
    showToast('스크린프린터 스퀴지 좌우 압력 교정을 마쳤습니다. 인쇄 횟수(수명)는 그대로입니다.');
  };

  return (
    <div
      id="predictive-maintenance-dashboard"
      className={`h-full w-full flex flex-col overflow-y-auto transition-colors p-6 space-y-6 ${
        isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Top Header */}
      <div
        className={`p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 shrink-0 transition-colors ${
          isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="flex items-center space-x-3.5">
          <div className="p-3 rounded-xl bg-gradient-to-tr from-rose-600 to-indigo-700 text-white shadow-lg shadow-rose-600/20">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-base font-bold">3.4 SMT 설비 예지보전 & 수명 예측 (PdM Telemetry)</h1>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30">
                Predictive Maintenance
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              장착기 노즐 진공압력, 스퀴지 마모도, 리플로우 오븐 히터/팬 진동 텔레메트리를 분석하여 설비 고장 및 자재 손실을 사전 차단합니다.
            </p>
          </div>
        </div>

        {/* Global Health Index Badge */}
        <div className="flex items-center space-x-3">
          <div className={`px-4 py-2 rounded-xl border flex items-center space-x-3 ${
            isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-100 border-slate-300'
          }`}>
            <Activity className={`w-5 h-5 ${healthColor}`} />
            <div>
              <div className="text-[10px] text-slate-400 font-semibold uppercase">전체 설비 건전도 (Health Index)</div>
              <div id="pdm-health-index" className={`text-sm font-bold font-mono ${healthColor}`}>
                정상 설비 {health.pct}% ({health.normal}/{health.total}) · {health.label}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Toast */}
      {actionToast && (
        <div
          id="pdm-action-toast"
          role="status"
          data-tone={actionToast.tone}
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-lg animate-in fade-in slide-in-from-top-2 ${
            actionToast.tone === 'warning'
              ? `bg-amber-500/15 border-amber-500/50 ${isDark ? 'text-amber-300' : 'text-amber-800'}`
              : `bg-emerald-500/20 border-emerald-500/40 ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`
          }`}
        >
          <div className="flex items-center space-x-2">
            {actionToast.tone === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
            ) : (
              <Check className="w-4 h-4 shrink-0 text-emerald-500" />
            )}
            <span>{actionToast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionToast(null)}
            className={`text-xs cursor-pointer font-bold px-2 ${actionToast.tone === 'warning' ? 'text-amber-600 hover:text-amber-400' : 'text-emerald-600 hover:text-emerald-400'}`}
          >
            닫기
          </button>
        </div>
      )}

      {/* Sub Tabs */}
      <div
        className={`px-3 py-2 rounded-xl border flex space-x-2 shrink-0 text-xs font-bold ${
          isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={() => setActivePdMTab('overview')}
          className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
            activePdMTab === 'overview'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>예지정비 알람 & 잔여 수명(RUL)</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePdMTab('mounterNozzles')}
          className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
            activePdMTab === 'mounterNozzles'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>마운터 12-노즐 진공 & 마모 매트릭스</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePdMTab('spiSqueegee')}
          className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
            activePdMTab === 'spiSqueegee'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>SPI 스퀴지 날 수명 & 압력 편차</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePdMTab('reflowOven')}
          className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
            activePdMTab === 'reflowOven'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>리플로우 10-존 히터 & 모터 진동</span>
        </button>
      </div>

      {/* Tab 1: Overview & Active Alerts */}
      {activePdMTab === 'overview' && (
        <div className="space-y-6">
          {/* Active PdM Alerts List */}
          <div
            className={`p-5 rounded-2xl border space-y-4 ${
              isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                <h3 className="font-bold text-sm">실시간 설비 예지정비 긴급 처방 알람 (PdM Actionable Alerts)</h3>
              </div>
              <span className="text-xs text-rose-400 font-mono font-bold">
                열린 경보 {openAlertList.length}건 · 정비 오더 대기 {openAlertList.filter((a) => !a.autoWorkOrderCreated).length}건
              </span>
            </div>

            <div className="space-y-3">
              {alerts.map((alt) => {
                const isOpen = isAlertOpen(alt, equipment);
                return (
                <div
                  key={alt.id}
                  data-alert-id={alt.id}
                  data-alert-open={isOpen ? 'true' : 'false'}
                  className={`p-4 rounded-xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-colors ${
                    !isOpen
                      ? isDark ? 'bg-emerald-950/20 border-emerald-800/50 opacity-80' : 'bg-emerald-50 border-emerald-200 opacity-80'
                      : alt.severity === 'CRITICAL'
                      ? isDark ? 'bg-rose-950/30 border-rose-800/60' : 'bg-rose-50 border-rose-200'
                      : alt.severity === 'WARNING'
                      ? isDark ? 'bg-amber-950/30 border-amber-800/60' : 'bg-amber-50 border-amber-200'
                      : isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase ${
                        alt.severity === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          : alt.severity === 'WARNING'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                      }`}>
                        {alt.severity}
                      </span>
                      {!isOpen && (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-500/20 text-emerald-500 border border-emerald-500/30">
                          해결됨 · 정비 완료
                        </span>
                      )}
                      <span className="text-xs font-bold">{alt.title}</span>
                      <span className="text-[11px] font-mono text-slate-400">({alt.componentTag})</span>
                    </div>

                    <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      <strong>예상 영향:</strong> {alt.impactIfIgnored}
                    </p>
                    <p className="text-xs text-blue-400 font-medium">
                      <strong>권고 조치:</strong> {alt.prescribedAction}
                    </p>
                  </div>

                  {/* RUL & Action Button */}
                  {isOpen ? (
                  <div className="flex items-center space-x-4 shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block uppercase">잔여 유효 수명 (RUL)</span>
                      <span className={`text-base font-bold font-mono ${alt.estimatedRULHours < 24 ? 'text-rose-400' : 'text-amber-400'}`}>
                        {alt.estimatedRULHours}시간 후 고장 예측
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDispatchWorkOrder(alt.id)}
                      disabled={alt.autoWorkOrderCreated}
                      className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                        alt.autoWorkOrderCreated
                          ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 cursor-default'
                          : 'bg-rose-600 hover:bg-rose-500 text-white shadow-md'
                      }`}
                    >
                      {alt.autoWorkOrderCreated ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>정비 오더 발령됨</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>1-Click MES 정비 발령</span>
                        </>
                      )}
                    </button>
                  </div>
                  ) : (
                    <div className="text-xs font-bold text-emerald-500 shrink-0">정비 이력에 기록됨</div>
                  )}
                </div>
                );
              })}
            </div>
          </div>

          {/* 정비 이력: 서버에 공유돼 다른 PC·다음 교대도 같은 기록을 본다(서버가 없으면 이 브라우저에만) */}
          <div
            id="pdm-maintenance-log"
            className={`p-5 rounded-2xl border space-y-3 ${
              isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-sm">정비 이력 (Maintenance Log)</h3>
              </div>
              <div className="flex items-center gap-2">
                <span
                  id="pdm-sync-status"
                  data-sync={syncStatus}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    syncStatus === 'shared'
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : syncStatus === 'local'
                        ? 'bg-amber-500/15 text-amber-600'
                        : 'bg-slate-500/15 text-slate-400'
                  }`}
                  title={
                    syncStatus === 'shared'
                      ? '다른 PC와 다음 교대도 같은 설비 상태와 정비 이력을 봅니다.'
                      : syncStatus === 'local'
                        ? '서버에 연결되지 않아 이 브라우저에만 저장합니다.'
                        : '서버 연결을 확인하고 있습니다.'
                  }
                >
                  {syncStatus === 'shared'
                    ? `서버 공유${syncedAt ? ` · ${syncedAt.slice(11)} 확인` : ''}`
                    : syncStatus === 'local'
                      ? '이 브라우저에만 저장'
                      : '연결 확인 중'}
                </span>
                <span className="text-xs text-slate-400 font-mono">{maintenanceLog.length}건</span>
              </div>
            </div>
            {maintenanceLog.length === 0 ? (
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                아직 기록이 없습니다. 노즐 세척·교체, 오븐 Zone 점검 완료, 스퀴지 교정을 하면 여기에 시각과 전후 값이 남습니다.
              </p>
            ) : (
              <ul className="space-y-2">
                {maintenanceLog.map((m) => (
                  <li key={m.id} className={`p-3 rounded-xl border text-xs ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-slate-400">{m.at}</span>
                      <strong>{m.target}</strong>
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-500 text-[10px] font-bold">{m.action}</span>
                    </div>
                    <div className={`mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>전: {m.before}</div>
                    <div className="mt-0.5 text-emerald-500">후: {m.after}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Mounter 12-Nozzle Grid */}
      {activePdMTab === 'mounterNozzles' && (
        <div
          className={`p-5 rounded-2xl border space-y-4 ${
            isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <h3 className="font-bold text-sm">마운터 12개 흡착 노즐 진공 압력 및 마모 상태 매트릭스</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              기준 진공 규격: -85.0 ~ -95.0 kPa
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {nozzles.map((noz) => (
              <div
                key={noz.nozzleId}
                data-testid={`nozzle-card-${noz.nozzleId}`}
                data-status={noz.status}
                className={`p-3.5 rounded-xl border flex flex-col justify-between transition-all ${
                  noz.status === 'REPLACE_REQUIRED'
                    ? isDark ? 'bg-rose-950/40 border-rose-700/80 ring-1 ring-rose-500/30' : 'bg-rose-50 border-rose-300'
                    : noz.status === 'WARNING'
                    ? isDark ? 'bg-amber-950/30 border-amber-700/60' : 'bg-amber-50 border-amber-300'
                    : isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-xs">Nozzle #{noz.nozzleId}</span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                      noz.status === 'REPLACE_REQUIRED'
                        ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        : noz.status === 'WARNING'
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    }`}>
                      {nozzleStatusLabel(noz.status)}
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] font-mono mb-3">
                    <div className="flex justify-between">
                      <span className="text-slate-400">진공압력:</span>
                      <strong className={noz.currentVacuumKPa > -85 ? 'text-rose-400' : 'text-emerald-400'}>
                        {noz.currentVacuumKPa} kPa
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">자재 낙하(24h):</span>
                      <strong className={noz.pickupFailureCount24h > 10 ? 'text-rose-400' : 'text-slate-200'}>
                        {noz.pickupFailureCount24h}회
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">마모도:</span>
                      <strong className={noz.wearPercentage > 75 ? 'text-rose-400' : 'text-amber-400'}>
                        {noz.wearPercentage}%
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">잔여 수명:</span>
                      <strong className="text-cyan-400">{noz.remainingUsefulHours}h</strong>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    id={`btn-clean-nozzle-${noz.nozzleId}`}
                    onClick={() => handleCleanNozzle(noz.nozzleId)}
                    title="막힘을 풀어 진공을 회복합니다. 마모와 남은 수명은 그대로입니다."
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                    }`}
                  >
                    세척
                  </button>
                  <button
                    type="button"
                    id={`btn-replace-nozzle-${noz.nozzleId}`}
                    onClick={() => handleReplaceNozzle(noz.nozzleId)}
                    title="새 노즐로 바꿉니다. 마모 0%, 남은 수명 1,000시간."
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      noz.status === 'REPLACE_REQUIRED'
                        ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm'
                        : isDark
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                    }`}
                  >
                    교체
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: SPI Squeegee Blade */}
      {activePdMTab === 'spiSqueegee' && (
        <div
          className={`p-5 rounded-2xl border space-y-4 ${
            isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              <h3 className="font-bold text-sm">스크린프린터 메탈 스퀴지 날(Blade) 마모도 & 압력 프로파일</h3>
            </div>
            <button
              type="button"
              onClick={handleCalibrateSqueegee}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
            >
              1-Click 좌우 압력 교정
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <div className="text-xs text-slate-400 font-semibold mb-1">인쇄 스트로크 누적 횟수</div>
              <div className="text-2xl font-bold font-mono text-cyan-400">
                {squeegee.currentPrintCycles.toLocaleString()} / {squeegee.maxRatedCycles.toLocaleString()}
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 mt-3 overflow-hidden">
                <div
                  className="h-full bg-cyan-500 rounded-full"
                  style={{ width: `${(squeegee.currentPrintCycles / squeegee.maxRatedCycles) * 100}%` }}
                />
              </div>
            </div>

            <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <div className="text-xs text-slate-400 font-semibold mb-1">스퀴지 엣지 마모 깊이 (Wear Depth)</div>
              <div className="text-2xl font-bold font-mono text-amber-400">{squeegee.bladeEdgeWearMm} mm</div>
              <div className="text-[11px] text-slate-400 mt-2">교체 권고 한계치: 0.25 mm</div>
            </div>

            <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <div className="text-xs text-slate-400 font-semibold mb-1">좌/우 인쇄 압력 편차 (Left/Right Delta)</div>
              <div className={`text-2xl font-bold font-mono ${squeegee.leftRightPressureDeltaKg > 0.2 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {squeegee.leftRightPressureDeltaKg} kg
              </div>
              <div className="text-[11px] text-slate-400 mt-2">허용 편차: &lt;= 0.10 kg</div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Reflow Oven 10-Zone */}
      {activePdMTab === 'reflowOven' && (
        <div
          className={`p-5 rounded-2xl border space-y-4 ${
            isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Flame className="w-4 h-4 text-orange-400" />
              <h3 className="font-bold text-sm">리플로우 오븐 10-Zone 열전대(TC) & 송풍 모터 진동 텔레메트리</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              납땜 피크 허용 공차: ±2.0°C
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {reflowZones.map((zone) => (
              <div
                key={zone.zoneIndex}
                data-testid={`zone-card-${zone.zoneIndex}`}
                data-status={zone.status}
                className={`p-3.5 rounded-xl border transition-all ${
                  zone.status !== 'OPTIMAL'
                    ? isDark ? 'bg-rose-950/40 border-rose-700/80' : 'bg-rose-50 border-rose-300'
                    : isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-xs">Zone #{zone.zoneIndex} ({zone.zoneType})</span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                    zone.status !== 'OPTIMAL'
                      ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  }`}>
                    {zone.status}
                  </span>
                </div>

                <div className="space-y-1 text-[11px] font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-400">설정/실측:</span>
                    <strong className="text-cyan-400">{zone.setpointTempC}°C / {zone.actualTempC}°C</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">온도 편차:</span>
                    <strong className={Math.abs(zone.tempDeltaC) > 2.0 ? 'text-rose-400 font-bold' : 'text-slate-200'}>
                      {zone.tempDeltaC > 0 ? `+${zone.tempDeltaC}` : zone.tempDeltaC}°C
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">히터 전류:</span>
                    <strong className="text-amber-400">{zone.heaterCurrentAmps} A</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">팬 진동:</span>
                    <strong className={zone.vibrationMmPerSec > 3.0 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                      {zone.vibrationMmPerSec} mm/s
                    </strong>
                  </div>
                </div>
                {zone.status !== 'OPTIMAL' && measureZone !== zone.zoneIndex && (
                  <button
                    type="button"
                    id={`btn-service-zone-${zone.zoneIndex}`}
                    onClick={() => openMeasure(zone.zoneIndex)}
                    title="히터·팬 점검을 마친 뒤 누릅니다. 다시 잰 값을 넣으면 상태를 다시 판정하고 정비 이력에 남깁니다."
                    className="mt-3 w-full py-1.5 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                  >
                    점검 완료 기록
                  </button>
                )}
                {measureZone === zone.zoneIndex && (
                  <form
                    id={`zone-measure-form-${zone.zoneIndex}`}
                    className="mt-3 space-y-1.5 text-[11px]"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleServiceZone(zone.zoneIndex);
                    }}
                  >
                    <p className={isDark ? 'text-slate-400' : 'text-slate-500'}>점검 뒤 다시 잰 값(미리 넣은 값은 예시)</p>
                    {(Object.keys(MEASURE_LABEL) as (keyof ZoneMeasurement)[]).map((k) => (
                      <label key={k} className="flex items-center justify-between gap-2">
                        <span className="text-slate-400 shrink-0">{MEASURE_LABEL[k]}</span>
                        <input
                          id={`zone-${zone.zoneIndex}-${k}`}
                          type="number"
                          inputMode="decimal"
                          step="any"
                          value={measureDraft[k]}
                          onChange={(e) => setMeasureDraft((d) => ({ ...d, [k]: e.target.value }))}
                          className={`w-20 px-1.5 py-0.5 rounded border font-mono text-right ${
                            isDark ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                      </label>
                    ))}
                    {measureError && <p className="text-rose-400">{measureError}</p>}
                    <div className="flex gap-1.5 pt-1">
                      <button
                        type="submit"
                        id={`btn-zone-measure-save-${zone.zoneIndex}`}
                        disabled={!!measureError}
                        className="flex-1 py-1.5 rounded-lg font-bold bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                      >
                        기록
                      </button>
                      <button
                        type="button"
                        onClick={() => setMeasureZone(null)}
                        className={`flex-1 py-1.5 rounded-lg font-bold border cursor-pointer ${isDark ? 'border-slate-700 text-slate-300' : 'border-slate-300 text-slate-600'}`}
                      >
                        취소
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
