import { createBrowserRouter, Link } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Billing } from './pages/Billing';
import { Overview } from './pages/Overview';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { Team } from './pages/Team';

function NotFound() {
  return (
    <div className="empty">
      <h1>This page doesn’t exist</h1>
      <Link className="button" to="/">
        Back to the overview
      </Link>
    </div>
  );
}

export const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <Layout />,
      children: [
        { index: true, element: <Overview /> },
        { path: 'reports', element: <Reports /> },
        { path: 'team', element: <Team /> },
        { path: 'billing', element: <Billing /> },
        { path: 'settings', element: <Settings /> },
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  // On GitHub Pages the app lives under /flagsmith-toolbar/.
  { basename: import.meta.env.BASE_URL.replace(/\/+$/, '') || '/' },
);
