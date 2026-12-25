import { useEffect } from 'react';
import { usePdMStore } from '../stores/usePdMStore';

/** 설비 상태·정비 이력을 서버와 맞춘다: 처음 열 때, 창으로 돌아올 때, 화면이 보이는 동안 15초마다 */
export function usePdMSync() {
  useEffect(() => {
    const pull = () => {
      if (document.visibilityState === 'visible') void usePdMStore.getState().pullShared();
    };
    pull();
    const timer = window.setInterval(pull, 15_000);
    window.addEventListener('focus', pull);
    document.addEventListener('visibilitychange', pull);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', pull);
      document.removeEventListener('visibilitychange', pull);
    };
  }, []);
}
