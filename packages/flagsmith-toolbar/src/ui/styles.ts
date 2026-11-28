/** Styles for the toolbar. They live inside a Shadow DOM, so the host page can't affect them. */
export const css = /* css */ `
:host { all: initial; }

.fst {
  --fst-bg: #ffffff;
  --fst-surface: #f7f6fb;
  --fst-hover: #f0eef8;
  --fst-border: #e6e3f0;
  --fst-text: #1a1822;
  --fst-muted: #6b6780;
  --fst-accent: #6837fc;
  --fst-accent-ink: #ffffff;
  --fst-accent-soft: #efe9ff;
  --fst-green: #077348;
  --fst-green-soft: #e2f5ec;
  --fst-amber: #9a5b00;
  --fst-amber-soft: #fff2dc;
  --fst-blue: #1b64c9;
  --fst-blue-soft: #e6f0ff;
  --fst-pink: #b0287b;
  --fst-pink-soft: #fbe6f3;
  --fst-red: #b0262b;
  --fst-red-soft: #fde8e8;
  --fst-shadow: 0 24px 60px rgba(24, 16, 52, 0.18), 0 2px 10px rgba(24, 16, 52, 0.08);
  font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  font-size: 13px;
  line-height: 1.45;
  color: var(--fst-text);
  color-scheme: light;
  -webkit-font-smoothing: antialiased;
}

@media (prefers-color-scheme: dark) {
  .fst {
    --fst-bg: #17161e;
    --fst-surface: #1f1e28;
    --fst-hover: #262532;
    --fst-border: #302e3d;
    --fst-text: #f2f1f7;
    --fst-muted: #a19eb5;
    --fst-accent: #9b7dff;
    --fst-accent-ink: #120f1c;
    --fst-accent-soft: #2a2342;
    --fst-green: #43d19c;
    --fst-green-soft: #12291f;
    --fst-amber: #f3b660;
    --fst-amber-soft: #2e2413;
    --fst-blue: #74adff;
    --fst-blue-soft: #15233a;
    --fst-pink: #f58bcb;
    --fst-pink-soft: #33182a;
    --fst-red: #ff8084;
    --fst-red-soft: #331a1c;
    --fst-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    color-scheme: dark;
  }
}

*, *::before, *::after { box-sizing: border-box; }
button, input, select, textarea { font: inherit; color: inherit; margin: 0; }
button { cursor: pointer; }
code, kbd, pre, .fst-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; }
a { color: var(--fst-accent); }
:focus-visible { outline: 2px solid var(--fst-accent); outline-offset: 2px; }

/* Launcher ---------------------------------------------------------------- */
.fst-launcher {
  position: fixed; bottom: 20px; right: 20px;
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 14px 10px 12px; border: 0; border-radius: 999px;
  background: var(--fst-accent); color: var(--fst-accent-ink);
  font-weight: 600; font-size: 13px; box-shadow: var(--fst-shadow);
  transition: transform 120ms ease;
}
.fst--left .fst-launcher { right: auto; left: 20px; }
.fst-launcher:hover { transform: translateY(-1px); }
.fst-launcher svg { width: 16px; height: 16px; }
.fst-badge {
  min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px;
  display: inline-flex; align-items: center; justify-content: center;
  background: #ffffff; color: #6837fc; font-size: 11px; font-weight: 700;
}

/* Preview banner ------------------------------------------------------------ */
.fst-banner {
  position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: 10px; max-width: calc(100vw - 24px);
  padding: 6px 6px 6px 8px; border-radius: 999px;
  background: #1a1822; color: #ffffff; font-size: 12.5px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25); white-space: nowrap;
}
/* In push mode the page is narrower, so centre the banner on the page, not the window. */
.fst--pushed .fst-banner { left: calc((100vw - 424px) / 2); }
.fst--pushed.fst--left .fst-banner { left: calc(424px + (100vw - 424px) / 2); }
.fst-banner-tag {
  padding: 2px 8px; border-radius: 999px; background: #6837fc; color: #fff;
  font-weight: 700; font-size: 11px; letter-spacing: 0.02em; text-transform: uppercase;
}
.fst-banner-text { overflow: hidden; text-overflow: ellipsis; }
.fst-banner-muted { color: #b9b4cc; }
.fst-banner-btn {
  border: 0; border-radius: 999px; padding: 5px 10px;
  background: #ffffff; color: #1a1822; font-weight: 600; font-size: 12px;
}

/* Panel --------------------------------------------------------------------- */
.fst-panel {
  position: fixed; top: 12px; right: 12px; bottom: 12px;
  width: 400px; max-width: calc(100vw - 24px);
  display: flex; flex-direction: column;
  background: var(--fst-bg); border: 1px solid var(--fst-border); border-radius: 16px;
  box-shadow: var(--fst-shadow); overflow: hidden;
}
.fst--left .fst-panel { right: auto; left: 12px; }
.fst-panel:focus { outline: none; }
.fst-header { display: flex; align-items: center; justify-content: space-between; padding: 14px 14px 6px 16px; }
.fst-title { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 14px; }
.fst-title svg { width: 18px; height: 18px; color: var(--fst-accent); }
.fst-icon-btn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; border: 0; border-radius: 8px; background: transparent; color: var(--fst-muted);
}
.fst-icon-btn:hover { background: var(--fst-hover); color: var(--fst-text); }
.fst-icon-btn:disabled { cursor: default; }
.fst-icon-btn svg { width: 16px; height: 16px; }
.fst-icon-btn.is-spinning svg { animation: fst-spin 800ms linear infinite; }
.fst-header-actions { display: flex; align-items: center; gap: 2px; }
.fst-setup-chip {
  display: inline-flex; align-items: center; gap: 4px; margin-right: 4px; padding: 3px 8px;
  border: 0; border-radius: 999px; font-size: 11.5px; font-weight: 700; white-space: nowrap;
}
.fst-setup-chip svg { width: 12px; height: 12px; }
.fst-setup-chip--ok { background: var(--fst-green-soft); color: var(--fst-green); }
.fst-setup-chip--warning { background: var(--fst-amber-soft); color: var(--fst-amber); }
.fst-setup-chip--problem { background: var(--fst-red-soft); color: var(--fst-red); }
.fst-refresh { margin: 0; padding: 6px 16px; font-size: 12px; font-weight: 600; }
.fst-refresh--loading { color: var(--fst-muted); }
.fst-refresh--updated { background: var(--fst-blue-soft); color: var(--fst-blue); }
.fst-refresh--unchanged { background: var(--fst-green-soft); color: var(--fst-green); }
.fst-refresh--error { background: var(--fst-red-soft); color: var(--fst-red); }
.fst-connection {
  display: flex; align-items: center; gap: 8px; padding: 0 16px 10px;
  color: var(--fst-muted); font-size: 12px; min-width: 0;
}
.fst-connection > span:nth-child(2) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fst-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--fst-muted); flex: none; }
.fst-dot--ok { background: var(--fst-green); box-shadow: 0 0 0 3px var(--fst-green-soft); }
.fst-env { margin-left: auto; padding: 1px 6px; border-radius: 6px; background: var(--fst-surface); color: var(--fst-muted); flex: none; }
.fst-tabs {
  display: flex; gap: 0; padding: 0 8px; border-bottom: 1px solid var(--fst-border);
  overflow-x: auto; scrollbar-width: none;
}
.fst-tabs::-webkit-scrollbar { display: none; }
.fst-tab {
  position: relative; flex: none; padding: 9px 7px 10px; border: 0; background: transparent;
  color: var(--fst-muted); font-weight: 600; font-size: 12.5px; white-space: nowrap;
}
.fst-tab-dot {
  display: inline-block; width: 6px; height: 6px; margin-left: 4px; border-radius: 50%;
  background: var(--fst-amber); vertical-align: middle;
}
.fst-tab:hover { color: var(--fst-text); }
.fst-tab.is-active { color: var(--fst-accent); }
.fst-tab.is-active::after {
  content: ''; position: absolute; left: 8px; right: 8px; bottom: -1px; height: 2px;
  border-radius: 2px; background: var(--fst-accent);
}
.fst-body { flex: 1; overflow-y: auto; padding: 12px; }
.fst-footer {
  display: flex; justify-content: space-between; gap: 8px; padding: 8px 14px;
  border-top: 1px solid var(--fst-border); color: var(--fst-muted); font-size: 11.5px;
}
.fst-footer a { color: var(--fst-muted); }
kbd {
  display: inline-block; padding: 0 5px; border: 1px solid var(--fst-border); border-bottom-width: 2px;
  border-radius: 5px; background: var(--fst-surface); font-size: 11px;
}

/* Shared pieces ------------------------------------------------------------- */
.fst-stack { display: flex; flex-direction: column; gap: 10px; }
.fst-muted { color: var(--fst-muted); }
.fst-note { margin: 0; color: var(--fst-muted); font-size: 12px; }
.fst-error { margin: 0; color: var(--fst-red); }
.fst-section-title { margin: 4px 2px 0; color: var(--fst-muted); font-size: 11.5px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
.fst-card { padding: 12px; border: 1px solid var(--fst-border); border-radius: 12px; background: var(--fst-bg); }
.fst-card p { margin: 6px 0 10px; color: var(--fst-muted); }
.fst-card-title { display: flex; align-items: center; gap: 6px; font-weight: 700; }
.fst-card-title svg { width: 15px; height: 15px; color: var(--fst-accent); }
.fst-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px;
  border: 1px solid var(--fst-border); border-radius: 8px; background: var(--fst-bg);
  font-weight: 600; font-size: 12.5px; text-decoration: none; color: var(--fst-text);
}
.fst-btn:hover { background: var(--fst-hover); }
.fst-btn:disabled { opacity: 0.55; cursor: default; }
.fst-btn svg { width: 13px; height: 13px; }
.fst-btn--primary { border-color: var(--fst-accent); background: var(--fst-accent); color: var(--fst-accent-ink); }
.fst-btn--primary:hover { background: var(--fst-accent); filter: brightness(1.08); }
.fst-link-btn { padding: 0; border: 0; background: none; color: var(--fst-accent); font-weight: 600; font-size: 12.5px; }
.fst-link-btn:hover { text-decoration: underline; }
.fst-status { margin-left: 8px; color: var(--fst-green); font-weight: 600; font-size: 12px; }
.fst-input {
  width: 100%; padding: 7px 10px; border: 1px solid var(--fst-border); border-radius: 8px;
  background: var(--fst-bg); font-size: 12.5px;
}
.fst-input:focus { outline: none; border-color: var(--fst-accent); box-shadow: 0 0 0 3px var(--fst-accent-soft); }
textarea.fst-input { resize: vertical; min-height: 64px; }
.fst-label { display: block; margin-bottom: 4px; color: var(--fst-muted); font-size: 12px; font-weight: 600; }
.fst-pre {
  max-height: 220px; margin: 10px 0 0; padding: 10px; overflow: auto; border-radius: 8px;
  background: var(--fst-surface); white-space: pre-wrap; word-break: break-word; font-size: 11.5px;
}
.fst-empty { padding: 18px 8px; color: var(--fst-muted); text-align: center; }
.fst-empty p { margin: 0 0 6px; }
.fst-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
.fst-chip {
  display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px;
  background: var(--fst-surface); color: var(--fst-muted); font-size: 11.5px; font-weight: 600;
}
.fst-chip--identity { background: var(--fst-pink-soft); color: var(--fst-pink); }
.fst-chip--exposure { background: var(--fst-blue-soft); color: var(--fst-blue); }
.fst-chip--event { background: var(--fst-green-soft); color: var(--fst-green); }
.fst-spinner {
  width: 12px; height: 12px; border-radius: 50%; flex: none;
  border: 2px solid var(--fst-accent-soft); border-top-color: var(--fst-accent);
  animation: fst-spin 700ms linear infinite;
}
@keyframes fst-spin { to { transform: rotate(360deg); } }

/* Welcome and "viewing as" ------------------------------------------------- */
.fst-welcome { padding: 12px; border-radius: 12px; background: var(--fst-accent-soft); }
.fst-welcome-title { display: block; margin-bottom: 6px; }
.fst-welcome ol { margin: 0 0 8px; padding-left: 18px; }
.fst-welcome li { margin: 3px 0; }
.fst-welcome-note { margin: 0 0 10px; color: var(--fst-muted); font-size: 12px; }
.fst-viewing {
  display: flex; align-items: center; gap: 8px; padding: 8px 10px;
  border-radius: 10px; background: var(--fst-surface); font-size: 12.5px;
}
.fst-viewing svg { width: 14px; height: 14px; color: var(--fst-muted); flex: none; }
.fst-viewing > span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Flags list ---------------------------------------------------------------- */
.fst-search { padding-left: 10px; }
.fst-segmented { display: flex; gap: 4px; padding: 3px; border-radius: 10px; background: var(--fst-surface); }
.fst-segment {
  flex: 1; padding: 5px 6px; border: 0; border-radius: 8px; background: transparent;
  color: var(--fst-muted); font-weight: 600; font-size: 12px; white-space: nowrap;
}
.fst-segment.is-active { background: var(--fst-bg); color: var(--fst-text); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08); }
.fst-segment-count { margin-left: 4px; color: var(--fst-muted); font-weight: 500; }
.fst-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
.fst-flag { border: 1px solid var(--fst-border); border-radius: 12px; background: var(--fst-bg); transition: border-color 120ms ease; }
.fst-flag:hover { border-color: color-mix(in srgb, var(--fst-accent) 35%, var(--fst-border)); }
.fst-flag.is-changed { border-color: var(--fst-amber); box-shadow: inset 3px 0 0 var(--fst-amber); }
.fst-flag.is-fresh { border-color: var(--fst-blue); animation: fst-flash 1.2s ease-out 2; }
@keyframes fst-flash { 0% { background: var(--fst-blue-soft); } 100% { background: var(--fst-bg); } }
.fst-fresh {
  flex: none; padding: 0 6px; border-radius: 999px; background: var(--fst-blue-soft); color: var(--fst-blue);
  font-size: 10.5px; font-weight: 700; font-family: inherit;
}
.fst-flag-main { display: flex; align-items: center; gap: 8px; padding: 8px 10px 8px 12px; }
.fst-flag-summary {
  flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; padding: 0;
  border: 0; background: none; text-align: left;
}
.fst-flag-name { display: flex; align-items: center; gap: 6px; min-width: 0; font-weight: 600; }
.fst-flag-name code { min-width: 0; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fst-used { width: 6px; height: 6px; border-radius: 50%; background: var(--fst-accent); flex: none; }
.fst-type {
  flex: none; margin-left: auto; padding: 0 5px; border: 1px solid var(--fst-border); border-radius: 5px;
  color: var(--fst-muted); font-size: 10.5px; font-weight: 600; line-height: 16px;
}
.fst-group { display: flex; flex-direction: column; gap: 6px; }
.fst-group-title { display: flex; align-items: center; gap: 6px; margin: 2px 2px 0; }
.fst-group-count { color: var(--fst-muted); font-weight: 500; letter-spacing: 0; }
.fst-pages code { padding: 0 4px; border-radius: 4px; background: var(--fst-surface); }
.fst-flag-meta { display: flex; align-items: center; gap: 6px; min-width: 0; }
.fst-flag-value { color: var(--fst-muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 150px; }
.fst-reason {
  flex: none; max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 600;
  background: var(--fst-surface); color: var(--fst-muted);
}
.fst-reason--segment { background: var(--fst-blue-soft); color: var(--fst-blue); }
.fst-reason--identity { background: var(--fst-pink-soft); color: var(--fst-pink); }
.fst-reason--split { background: var(--fst-green-soft); color: var(--fst-green); }
.fst-reason--experiment { background: var(--fst-accent-soft); color: var(--fst-accent); }
.fst-reason--override { background: var(--fst-amber-soft); color: var(--fst-amber); }
.fst-reason--error { background: var(--fst-red-soft); color: var(--fst-red); }
.fst-details { padding: 0 12px 12px; border-top: 1px dashed var(--fst-border); }
.fst-details p { margin: 10px 0 0; }
.fst-raw code { padding: 1px 6px; border-radius: 6px; background: var(--fst-surface); color: var(--fst-muted); }
.fst-value { margin-top: 12px; }
.fst-value-row { display: flex; gap: 6px; }
.fst-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }

/* Switch -------------------------------------------------------------------- */
.fst-switch {
  position: relative; flex: none; width: 34px; height: 20px; padding: 0; border: 0; border-radius: 999px;
  background: var(--fst-border); transition: background 120ms ease;
}
.fst-switch.is-on { background: var(--fst-green); }
.fst-switch-thumb {
  position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25); transition: transform 120ms ease;
}
.fst-switch.is-on .fst-switch-thumb { transform: translateX(14px); }

/* View as -------------------------------------------------------------------- */
.fst-current-name { margin-top: 4px; font-size: 15px; font-weight: 700; }
.fst-personas { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
.fst-persona {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 10px 12px; border: 1px solid var(--fst-border); border-radius: 12px;
}
.fst-persona.is-active { border-color: var(--fst-accent); background: var(--fst-accent-soft); }
.fst-persona > div { min-width: 0; }
.fst-persona > .fst-btn { flex: none; white-space: nowrap; }
.fst-persona-name { font-weight: 700; }
.fst-form { display: flex; flex-direction: column; gap: 8px; }

/* Events -------------------------------------------------------------------- */
.fst-events { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
.fst-event {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  padding: 8px 10px; border: 1px solid var(--fst-border); border-radius: 10px;
}
.fst-event-meta { width: 100%; color: var(--fst-muted); font-size: 11.5px; }

.fst-event.is-unsent { border-style: dashed; }

/* Setup check ------------------------------------------------------------------- */
.fst-setup { margin-bottom: 10px; padding: 10px 12px; border: 1px solid var(--fst-border); border-radius: 12px; background: var(--fst-surface); }
.fst-setup-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; }
.fst-setup-ok { display: flex; align-items: center; gap: 6px; margin: 4px 0 8px; color: var(--fst-green); font-weight: 600; }
.fst-setup-ok svg { width: 14px; height: 14px; }
.fst-issues { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; }
.fst-issue { display: flex; gap: 8px; align-items: flex-start; }
.fst-issue > svg { width: 15px; height: 15px; flex: none; margin-top: 2px; }
.fst-issue p { margin: 2px 0 0; color: var(--fst-muted); }
.fst-issue .fst-pre { margin-top: 6px; }
.fst-issue--problem > svg { color: var(--fst-red); }
.fst-issue--warning > svg { color: var(--fst-amber); }
.fst-issue--tip > svg { color: var(--fst-muted); }

/* Compare ----------------------------------------------------------------------- */
.fst-compare-pick { display: flex; align-items: flex-end; gap: 6px; }
.fst-picker { flex: 1; min-width: 0; }
.fst-select { appearance: auto; padding: 6px 8px; text-overflow: ellipsis; }
.fst-select option { color: var(--fst-text); background: var(--fst-bg); }
.fst-swap { flex: none; margin-bottom: 2px; }
.fst-loading { display: flex; align-items: center; gap: 8px; margin: 0; color: var(--fst-muted); }
.fst-compare-summary { margin: 2px 2px 0; }
.fst-compare-row { padding: 8px 12px 10px; }
.fst-compare-key { margin-bottom: 6px; font-weight: 600; }
.fst-compare-key code { font-size: 12.5px; }
.fst-side { display: grid; grid-template-columns: 92px 30px minmax(0, 1fr); align-items: center; gap: 4px 6px; padding: 3px 0; }
.fst-side .fst-reason { grid-column: 2 / 4; justify-self: start; max-width: 100%; }
.fst-side-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fst-muted); font-size: 12px; font-weight: 600; }
.fst-side-value { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fst-state { padding: 0 5px; border-radius: 6px; background: var(--fst-surface); color: var(--fst-muted); font-size: 11px; font-weight: 700; text-align: center; }
.fst-state.is-on { background: var(--fst-green-soft); color: var(--fst-green); }
.fst-same summary { cursor: pointer; color: var(--fst-muted); font-weight: 600; font-size: 12.5px; }

/* Experiments --------------------------------------------------------------------- */
.fst-callout {
  display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; border-radius: 10px;
  background: var(--fst-blue-soft); color: var(--fst-blue); font-size: 12.5px;
}
.fst-callout svg { width: 15px; height: 15px; flex: none; margin-top: 1px; }
.fst-exp { padding: 10px 12px; border: 1px solid var(--fst-border); border-radius: 12px; }
.fst-exp--good { border-color: color-mix(in srgb, var(--fst-green) 45%, var(--fst-border)); }
.fst-exp--bad { border-color: var(--fst-amber); box-shadow: inset 3px 0 0 var(--fst-amber); }
.fst-exp-head { display: flex; align-items: center; gap: 6px; }
.fst-exp-head svg { width: 15px; height: 15px; color: var(--fst-accent); }
.fst-exp-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 4px; color: var(--fst-muted); }
.fst-exp-status { display: flex; gap: 6px; align-items: flex-start; margin: 8px 0 0; }
.fst-exp-status svg { width: 14px; height: 14px; flex: none; margin-top: 2px; }
.fst-exp--good .fst-exp-status svg { color: var(--fst-green); }
.fst-exp--bad .fst-exp-status svg { color: var(--fst-amber); }
.fst-exp--neutral .fst-exp-status svg { color: var(--fst-muted); }

/* Small screens ----------------------------------------------------------------- */
@media (max-width: 560px) {
  .fst-panel, .fst--left .fst-panel { top: auto; left: 8px; right: 8px; bottom: 8px; width: auto; height: 80vh; }
  .fst-banner { top: 8px; bottom: auto; }
  .fst-banner-muted { display: none; }
  .fst-flag-value { max-width: 110px; }
}
`;
