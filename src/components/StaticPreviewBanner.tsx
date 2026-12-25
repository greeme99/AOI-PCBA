import { Info } from 'lucide-react';

export const LIVE_APP_URL = 'https://aoi-pcba-intelligence.onrender.com';

/** GitHub Pages 정적 미리보기에서만 보이는 안내 띠. 서버(/api)가 없어 AI·학습 DB가 동작하지 않음을 알린다. */
export function StaticPreviewBanner() {
  if (import.meta.env.VITE_STATIC_PREVIEW !== 'true') return null;
  return (
    <div
      id="static-preview-banner"
      role="note"
      className="flex items-center gap-2 px-4 py-1.5 text-xs border-b border-amber-500/30 bg-amber-500/10 text-amber-700"
    >
      <Info className="w-3.5 h-3.5 shrink-0" />
      <span>
        정적 미리보기입니다. 화면과 Playbook 데모는 그대로 쓸 수 있지만, AI 진단·8D 보고서·결함 학습 DB는 서버가 있는{' '}
        <a href={LIVE_APP_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
          운영 화면
        </a>
        에서만 동작합니다.
      </span>
    </div>
  );
}
