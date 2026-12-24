import React from 'react';
import { CentralFleetDashboard } from '../components/FleetControl/CentralFleetDashboard';
import { useInspectionStore } from '../stores/useInspectionStore';
import { useUIStore } from '../stores/useUIStore';

export default function FleetPage() {
  const smtLines = useInspectionStore((s) => s.smtLines);
  const activeLineId = useInspectionStore((s) => s.activeLineId);
  const selectLine = useInspectionStore((s) => s.selectLine);
  const selectModel = useInspectionStore((s) => s.selectModel);
  const boards = useInspectionStore((s) => s.boards);
  const recipes = useInspectionStore((s) => s.recipes);
  const currentBoard = useInspectionStore((s) => s.getCurrentBoard());
  const themeMode = useUIStore((s) => s.themeMode);

  // 관제 라인을 바꾸면 그 라인에서 생산 중인 모델 보드도 함께 연다(이전에는 라인만 바뀌고 보드는 그대로였다).
  const handleSelectLine = (lineId: string) => {
    selectLine(lineId);
    const model = smtLines.find((l) => l.id === lineId)?.currentModel;
    if (model && boards[model]) selectModel(model);
  };

  return (
    <CentralFleetDashboard
      lines={smtLines}
      activeLineId={activeLineId}
      onSelectLine={handleSelectLine}
      recipes={recipes}
      currentBoard={currentBoard}
      themeMode={themeMode}
    />
  );
}
