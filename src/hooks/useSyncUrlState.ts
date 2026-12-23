import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useInspectionStore } from '../stores/useInspectionStore';

/**
 * URL(line, model)과 스토어 선택을 양방향으로 맞춘다.
 * - URL이 바뀌면(뒤로가기, 링크) 스토어를 URL에 맞춘다.
 * - 스토어가 바뀌면(Import, 화면 내 선택) URL을 스토어에 맞춘다.
 * 이전에는 스토어가 바뀌어도 URL 값으로 되돌려, Import한 보드 선택이 ECU로 돌아갔다.
 */
export function useSyncUrlState() {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeLineId = useInspectionStore((s) => s.activeLineId);
  const currentModelKey = useInspectionStore((s) => s.currentModelKey);

  const selectLine = useInspectionStore((s) => s.selectLine);
  const selectModel = useInspectionStore((s) => s.selectModel);

  // 마지막으로 반영한 URL 값. 이것과 다르면 URL이 바뀐 것이다.
  const lastUrl = useRef<{ line: string | null; model: string | null } | null>(null);

  useEffect(() => {
    const line = searchParams.get('line');
    const model = searchParams.get('model');
    const prev = lastUrl.current;
    const urlChanged = !prev || prev.line !== line || prev.model !== model;

    if (urlChanged && line && model) {
      lastUrl.current = { line, model };
      if (line !== activeLineId) selectLine(line);
      if (model !== currentModelKey) selectModel(model);
      return;
    }

    if (line !== activeLineId || model !== currentModelKey) {
      const next = new URLSearchParams(searchParams);
      next.set('line', activeLineId);
      next.set('model', currentModelKey);
      lastUrl.current = { line: activeLineId, model: currentModelKey };
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, activeLineId, currentModelKey, selectLine, selectModel, setSearchParams]);
}
