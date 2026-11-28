/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FLAGSMITH_API?: string;
  readonly VITE_FLAGSMITH_EVENTS_API?: string;
  readonly VITE_FLAGSMITH_ENVIRONMENT_KEY?: string;
  readonly VITE_FLAGSMITH_DASHBOARD_URL?: string;
  readonly VITE_FLAGSMITH_PROJECT_ID?: string;
  readonly VITE_FLAGSMITH_STATE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
