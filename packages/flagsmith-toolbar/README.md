# flagsmith-toolbar

A developer toolbar for [Flagsmith](https://flagsmith.com), the open-source feature flag platform. It shows every flag your app reads, page by page, and why each one has its value. You can flip flags just for you, see your app as any user, and compare two users side by side. It checks that your experiments record their exposures and catches setup mistakes.

![Flagsmith Toolbar in a demo app: viewing the app as Kabir, then comparing him with Priya to see why only he has AI Insights](https://raw.githubusercontent.com/YashSoni998265/flagsmith-toolbar/main/docs/images/demo.gif)

## Install

```sh
npm install flagsmith-toolbar
```

```ts
import flagsmith from '@flagsmith/flagsmith';
import FlagsmithToolbar from 'flagsmith-toolbar';

FlagsmithToolbar.init(flagsmith, {
  enabled: import.meta.env.DEV, // keep it out of production
  personas: [
    { name: 'A real customer', identifier: 'priya@example.com' },
    { name: 'Any Pro user in India', traits: { plan: 'pro', country: 'IN' } },
  ],
});
```

Press <kbd>Shift</kbd>+<kbd>F</kbd> to open it. Call `init` before or after `flagsmith.init()`. It works with React (`FlagsmithProvider`), plain JavaScript, and any framework that uses the Flagsmith JS SDK.

To leave it out of your production bundle entirely, load it only in development:

```ts
if (import.meta.env.DEV) {
  const { default: FlagsmithToolbar } = await import('flagsmith-toolbar');
  FlagsmithToolbar.init(flagsmith);
}
```

### With a script tag

No build step needed. The script-tag build puts `window.FlagsmithToolbar` on the page:

```html
<script src="https://cdn.jsdelivr.net/npm/@flagsmith/flagsmith@12.6.0/index.js"></script>
<script src="https://cdn.jsdelivr.net/npm/flagsmith-toolbar@0.3.1/dist/index.global.js"></script>
<script>
  FlagsmithToolbar.init(flagsmith);
  flagsmith.init({ environmentID: 'YOUR_CLIENT_SIDE_KEY' });
</script>
```

## What it does

- **Every flag your app reads, page by page.** It follows single-page apps from page to page, and labels each flag On/off, Text, Number, JSON or Variant.
- **Why each flag has its value**, in plain words: "Segment: Pro plan", "Set for this user", "Split test: 50% bucket", "No rule matched".
- **Try the other side.** Flip any flag, or change its value, just for you. Nothing changes in Flagsmith.
- **View as anyone.** Pick a real customer, a ready-made persona, or type any traits. Flagsmith evaluates them live, and saves nothing for made-up users.
- **Compare two users.** See only the flags that differ, with each user's value and reason side by side.
- **Experiments.** See each user's variant, and whether the page recorded the exposure. While you preview, Experimentation events are held back, so test visits never count.
- **Setup check.** It catches:
  - a flag that doesn't exist (with a "did you mean");
  - a server-side key in the browser;
  - cached flags;
  - missing reasons;
  - events tracked while events are off;
  - experiment variants without a key.
- **Share and report.** Copy a link that opens the app in exactly your state, or the page's flags as a Markdown table for a bug report.

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `enabled` | `true` | Set to `false` to turn the toolbar off, for example in production |
| `personas` | `[]` | Users for "View as". Use `identifier` for a real identity, or `traits` alone for a made-up user that's never saved |
| `dashboardUrl`, `projectId` | | Turn on "Open in Flagsmith" links |
| `layout` | `'overlay'` | `'push'` makes room for the panel on wide screens |
| `position` | `'right'` | `'left'` or `'right'` |
| `hotkey` | `'shift+f'` | The shortcut that opens and closes the panel |
| `open` | `false` | Open the panel straight away |
| `storageKey` | `'flagsmith-toolbar'` | Where your changes are saved in `localStorage` |

`FlagsmithToolbar.show()` and `FlagsmithToolbar.hide()` open and close it from code. While it's open, `<html data-flagsmith-toolbar="open">` lets your app react.

## Requirements

- `@flagsmith/flagsmith` 12.6 or newer.
- Flagsmith 2.295 or newer, self-hosted or cloud, for the evaluation reasons.

It only uses the client-side environment key your app already has. It never takes your app down: bad saved state is ignored, and if it can't start, it logs and steps aside.

## More

The [GitHub repo](https://github.com/YashSoni998265/flagsmith-toolbar) has:
- the full docs;
- a SaaS demo app with 29 flags on self-hosted Flagsmith;
- a step-by-step testing guide;
- a plain HTML example.

[Issues](https://github.com/YashSoni998265/flagsmith-toolbar/issues) are welcome.

MIT © 2026 Yash Soni
