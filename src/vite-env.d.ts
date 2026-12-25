/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** GitHub Pages 정적 미리보기로 빌드할 때 'true'. 서버(/api)가 없다는 안내를 띄운다. */
  readonly VITE_STATIC_PREVIEW?: string;
}
