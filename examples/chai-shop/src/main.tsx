import flagsmith from '@flagsmith/flagsmith';
import { FlagsmithProvider } from '@flagsmith/flagsmith/react';
import FlagsmithToolbar from 'flagsmith-toolbar';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, MissingConfig } from './App';
import { personas } from './personas';
import './styles.css';

const api = import.meta.env.VITE_FLAGSMITH_API;
const environmentID = import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_KEY;
const root = createRoot(document.getElementById('root')!);

if (!api || !environmentID) {
  root.render(<MissingConfig />);
} else {
  // One call attaches the toolbar. The shop's own code doesn't change.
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
          // Experimentation events go to the self-hosted Flagsmith database.
          enableEvents: true,
          eventProcessorConfig: { eventsApiUrl: api.replace(/v1\/?$/, '') },
        }}
      >
        <App />
      </FlagsmithProvider>
    </StrictMode>,
  );
}
