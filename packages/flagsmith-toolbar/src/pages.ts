/**
 * Page awareness for single-page apps.
 *
 * A single-page app changes pages without a reload, so "the flags on this page" has to
 * start over whenever the app moves to another page. The toolbar notices that by
 * wrapping history.pushState and history.replaceState (which every router calls) and by
 * listening for popstate (back and forward) and hashchange.
 */

/** The page the app is showing: its path, plus the hash when a hash router uses it ("#/settings"). */
export function pageKey(location: { pathname: string; hash: string }): string {
  return location.hash.startsWith('#/') ? `${location.pathname}${location.hash}` : location.pathname;
}

type HistoryMethod = 'pushState' | 'replaceState';

/**
 * Calls onNavigate after anything that may have changed the page. The caller compares
 * page keys, since replaceState and hashchange often leave the page as it was.
 * Returns a function that stops watching and puts history back as it was.
 */
export function watchNavigation(onNavigate: () => void): () => void {
  if (typeof window === 'undefined' || !window.history) return () => {};
  const history = window.history as History & Partial<Record<HistoryMethod, unknown>>;
  let stopped = false;
  const notify = () => {
    if (!stopped) onNavigate();
  };

  const restores: Array<() => void> = [];
  for (const name of ['pushState', 'replaceState'] as const) {
    const original = history[name];
    if (typeof original !== 'function') continue;
    const own = Object.prototype.hasOwnProperty.call(history, name);
    const wrapper = function (this: History, ...args: Parameters<History[HistoryMethod]>) {
      const result = (original as History[HistoryMethod]).apply(this, args);
      notify();
      return result;
    };
    history[name] = wrapper;
    restores.push(() => {
      // Something else (an analytics script, another tool) may have wrapped history after
      // us. Leave its wrapper in place then; ours stays in its chain but does nothing.
      if (history[name] !== wrapper) return;
      if (own) history[name] = original;
      else delete history[name];
    });
  }
  window.addEventListener('popstate', notify);
  window.addEventListener('hashchange', notify);

  return () => {
    stopped = true;
    for (const restore of restores) restore();
    window.removeEventListener('popstate', notify);
    window.removeEventListener('hashchange', notify);
  };
}
