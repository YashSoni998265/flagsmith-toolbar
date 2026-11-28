import '@fontsource-variable/inter';
import flagsmith from '@flagsmith/flagsmith';
import { FlagsmithProvider } from '@flagsmith/flagsmith/react';
import FlagsmithToolbar from 'flagsmith-toolbar';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { personas, signedIn } from './account';
import { MissingConfig } from './components/MissingConfig';
import { router } from './router';
import './styles.css';

const api = import.meta.env.VITE_FLAGSMITH_API;
/** The signed-in user's flags at seed time (from `flagsmith evaluate --js`), so the first paint never waits. */
const snapshot = readSnapshot(import.meta.env.VITE_FLAGSMITH_STATE, api);
const environmentID = import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_KEY;
const root = createRoot(document.getElementById('root')!);

if (!api || !environmentID) {
  root.render(<MissingConfig />);
} else {
  // One call attaches the toolbar. Pulseboard's own code doesn't change.
  FlagsmithToolbar.init(flagsmith, {
    personas,
    layout: 'push',
    dashboardUrl: import.meta.env.VITE_FLAGSMITH_DASHBOARD_URL,
    projectId: import.meta.env.VITE_FLAGSMITH_PROJECT_ID,
  });

  root.render(
    <StrictMode>
      <FlagsmithProvider
        flagsmith={flagsmith}
        serverState={snapshot}
        options={{
          environmentID,
          api,
          // The signed-in user is identified, so plans, rollouts and the pricing experiment apply.
          identity: signedIn.identifier,
          traits: { ...signedIn.traits },
          // Start from the flags of the last visit, then refresh them from Flagsmith in the background.
          cacheFlags: true,
          // Experimentation events, sent every 3 seconds (the SDK's default is 10) so they show up quickly.
          // Self-hosted Flagsmith takes them on its own API; Flagsmith Cloud has a separate events API.
          enableEvents: true,
          eventProcessorConfig: { eventsApiUrl: import.meta.env.VITE_FLAGSMITH_EVENTS_API || api.replace(/v1\/?$/, ''), flushInterval: 3000 },
        }}
      >
        <RouterProvider router={router} />
      </FlagsmithProvider>
    </StrictMode>,
  );
}

function readSnapshot(encoded: string | undefined, api: string | undefined) {
  if (!encoded) return undefined;
  try {
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    // The snapshot names the API the CLI used; the app keeps talking to its own.
    return { ...JSON.parse(new TextDecoder().decode(bytes)), api };
  } catch {
    return undefined; // a bad snapshot only costs the instant first paint
  }
}
