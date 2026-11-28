import { useFlags, useFlagsmith, useFlagsmithLoading } from '@flagsmith/flagsmith/react';
import { BarChart3, Bell, ChevronsUpDown, CreditCard, LayoutDashboard, Megaphone, MessageCircle, PanelLeftClose, PanelLeftOpen, Search, Settings, Sparkles, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { PLAN_NAMES, signedIn, workspace } from '../account';
import { SHELL_FLAGS, asText } from '../flags';
import { toast, useToasts } from '../toast';
import { Avatar, FlagTag } from './ui';

export const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/team', label: 'Team', icon: Users },
  { to: '/billing', label: 'Billing', icon: CreditCard },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const SIDEBAR_KEY = 'pulseboard-sidebar';
type SidebarChoice = 'collapsed' | 'expanded' | null;

function readSidebarChoice(): SidebarChoice {
  try {
    const saved = window.localStorage.getItem(SIDEBAR_KEY);
    return saved === 'collapsed' || saved === 'expanded' ? saved : null;
  } catch {
    return null;
  }
}

/**
 * The sidebar folds to icons when you fold it. Until you choose, it also folds while
 * Flagsmith Toolbar is open on a smaller screen, to give the page room.
 */
function useSidebar() {
  const [choice, setChoice] = useState<SidebarChoice>(readSidebarChoice);
  const [toolbarOpen, setToolbarOpen] = useState(() => document.documentElement.dataset.flagsmithToolbar === 'open');
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 1599px)').matches);
  useEffect(() => {
    const html = document.documentElement;
    const observer = new MutationObserver(() => setToolbarOpen(html.dataset.flagsmithToolbar === 'open'));
    observer.observe(html, { attributes: true, attributeFilter: ['data-flagsmith-toolbar'] });
    const query = window.matchMedia('(max-width: 1599px)');
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => {
      observer.disconnect();
      query.removeEventListener('change', onChange);
    };
  }, []);
  const collapsed = choice ? choice === 'collapsed' : toolbarOpen && narrow;
  const toggle = () => {
    const next = collapsed ? 'expanded' : 'collapsed';
    setChoice(next);
    try {
      window.localStorage.setItem(SIDEBAR_KEY, next);
    } catch {
      // Storage blocked: the choice still holds until the page reloads.
    }
  };
  return { collapsed, toggle };
}

export function Layout() {
  const flags = useFlags(SHELL_FLAGS);
  const loading = useFlagsmithLoading();
  const flagsmith = useFlagsmith();
  // Reading the location re-renders the shell on every page change, so its flags count as read on each page.
  const { pathname } = useLocation();
  const [palette, setPalette] = useState(false);
  const sidebar = useSidebar();
  // Only the main area scrolls, so each new page starts at its top.
  const mainRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);
  // If Flagsmith is slow to answer, stop waiting after a moment: the app shows its defaults,
  // and the flags update it when they arrive.
  const [waitedLongEnough, setWaitedLongEnough] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaitedLongEnough(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  const dark = flags.dark_mode.enabled;
  const page = NAV.find((item) => (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)))?.label ?? 'Not found';

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => {
    document.title = `${page} · Pulseboard`;
  }, [page]);
  useEffect(() => {
    if (!flags.command_palette.enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPalette((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flags.command_palette.enabled]);

  // Pulseboard starts from remembered or snapshot flags, so this splash only shows when it has
  // no flags at all. If Flagsmith can't be reached, or takes too long, it carries on with defaults.
  const hasFlags = Object.keys(flagsmith.getAllFlags() ?? {}).length > 0;
  if (!hasFlags && loading?.isLoading && !loading.error && !waitedLongEnough) {
    return (
      <div className="splash" role="status" aria-label="Loading Pulseboard">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} width="44" height="44" alt="" />
        <span className="splash-bar" />
      </div>
    );
  }

  return (
    <div className="app" data-sidebar={sidebar.collapsed ? 'collapsed' : 'expanded'}>
      {flags.announcement_bar.enabled && (
        <div className="announcement">
          <Megaphone size={15} aria-hidden="true" />
          <span>{asText(flags.announcement_bar.value, 'Something new is here.')}</span>
          <Link to="/reports">See what&rsquo;s new</Link>
          <FlagTag name="announcement_bar" />
        </div>
      )}
      <div className="shell">
        <Sidebar supportChat={flags.support_chat.enabled} collapsed={sidebar.collapsed} onToggle={sidebar.toggle} />
        <div className="main" ref={mainRef}>
          <header className="topbar">
            <nav className="crumbs" aria-label="Breadcrumb">
              <span>{workspace.name}</span>
              <span className="crumbs-sep" aria-hidden="true">
                /
              </span>
              <strong>{page}</strong>
            </nav>
            {flags.command_palette.enabled && (
              <button className="search" type="button" onClick={() => setPalette(true)}>
                <Search size={15} aria-hidden="true" />
                <span>Search or jump to…</span>
                <kbd>⌘K</kbd>
              </button>
            )}
            <div className="topbar-right">
              <FlagTag name="command_palette" />
              <FlagTag name="dark_mode" />
              <button className="icon-button" type="button" aria-label="Notifications" onClick={() => toast('No new notifications.')}>
                <Bell size={17} />
                <span className="badge-dot" />
              </button>
              <div className="me">
                <Avatar name={signedIn.name} size={30} />
                <div className="me-text">
                  <strong>{signedIn.name}</strong>
                  <span>{signedIn.email}</span>
                </div>
              </div>
            </div>
          </header>
          <main className="content">
            <Outlet />
          </main>
        </div>
      </div>
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
      <Toasts />
    </div>
  );
}

function Sidebar({ supportChat, collapsed, onToggle }: { supportChat: boolean; collapsed: boolean; onToggle: () => void }) {
  return (
    <aside className="sidebar">
      <Link to="/" className="brand" aria-label="Pulseboard home">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} width="28" height="28" alt="" />
        <span>Pulseboard</span>
      </Link>
      <button
        className="workspace"
        type="button"
        title={`${workspace.name}, ${PLAN_NAMES[workspace.plan]} plan`}
        onClick={() => toast(`${workspace.name} is your only workspace.`)}
      >
        <span className="workspace-logo" aria-hidden="true">
          {workspace.name[0]}
        </span>
        <span className="workspace-text">
          <strong>{workspace.name}</strong>
          <span>{PLAN_NAMES[workspace.plan]} plan</span>
        </span>
        <ChevronsUpDown size={15} aria-hidden="true" />
      </button>
      <nav className="nav" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`} title={label}>
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-spacer" />
      {workspace.plan === 'free' && (
        <Link to="/billing" className="upgrade" title="Upgrade to Pro">
          <Sparkles size={16} aria-hidden="true" />
          <span>
            <strong>Upgrade to Pro</strong>
            <span>AI Insights, 90 days of data and CSV export</span>
          </span>
        </Link>
      )}
      {supportChat && (
        <button className="support" type="button" title="Chat with support" onClick={() => toast('Support chat is part of the demo, so nobody will reply.')}>
          <span className="support-icon" aria-hidden="true">
            <MessageCircle size={16} />
            <span className="online" />
          </span>
          <span className="support-text">
            <strong>Chat with support</strong>
            <span>Replies in about 5 minutes</span>
          </span>
          <span className="support-flag">
            <FlagTag name="support_chat" />
          </span>
        </button>
      )}
      <button className="sidebar-toggle" type="button" aria-expanded={!collapsed} aria-label={collapsed ? 'Expand the sidebar' : 'Collapse the sidebar'} title={collapsed ? 'Expand the sidebar' : 'Collapse the sidebar'} onClick={onToggle}>
        {collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
        <span>Collapse</span>
      </button>
    </aside>
  );
}

function CommandPalette({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const items = NAV.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()));
  const go = (to: string) => {
    navigate(to);
    onClose();
  };
  return (
    <div className="palette-backdrop" onClick={onClose}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Jump to a page" onClick={(event) => event.stopPropagation()}>
        <div className="palette-input">
          <Search size={16} aria-hidden="true" />
          <input
            autoFocus
            value={query}
            placeholder="Jump to a page…"
            aria-label="Jump to a page"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') onClose();
              if (event.key === 'Enter' && items[0]) go(items[0].to);
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <ul>
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <button type="button" onClick={() => go(to)}>
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            </li>
          ))}
          {items.length === 0 && <li className="palette-empty">No page called “{query}”.</li>}
        </ul>
      </div>
    </div>
  );
}

function Toasts() {
  const toasts = useToasts();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className="toast">
          {item.text}
        </div>
      ))}
    </div>
  );
}
