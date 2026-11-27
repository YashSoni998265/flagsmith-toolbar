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
        options={{
          environmentID,
          api,
          // The signed-in user is identified, so plans, rollouts and the pricing experiment apply.
          identity: signedIn.identifier,
          traits: { ...signedIn.traits },
          // Experimentation events go to the self-hosted Flagsmith database.
          enableEvents: true,
          // Sent every 3 seconds (the SDK's default is 10), so they show up in Flagsmith quickly.
          eventProcessorConfig: { eventsApiUrl: api.replace(/v1\/?$/, ''), flushInterval: 3000 },
        }}
      >
        <RouterProvider router={router} />
      </FlagsmithProvider>
    </StrictMode>,
  );
}
