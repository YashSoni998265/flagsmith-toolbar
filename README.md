# Flagsmith Toolbar

**A customer says your homepage looks different for her than for her friend. Why?** Flagsmith knows, but your app never tells you. Add one line, press <kbd>Shift</kbd>+<kbd>F</kbd>, and it does.

![Opening Flagsmith Toolbar in the Chai Shop demo and viewing the page as Priya, a Pro member in India](docs/images/demo.gif)

A developer toolbar for [Flagsmith](https://flagsmith.com), the open-source feature flag platform. It shows every flag on the page and why it has its value. You can flip flags just for you, see your app as any user, and compare two users side by side. It checks that your experiment's exposures are recorded and catches setup mistakes. It's built on, and tested against, self-hosted Flagsmith 2.295.

## Why

Flagsmith decides what each user sees, but your app never shows you. To answer "why is this button showing?" or "what does a Pro user in India see?", you jump between the app and the dashboard, create test users, and ask a teammate to flip a flag, which changes it for everyone.

LaunchDarkly and Unleash both ship a developer toolbar for this, and Flagsmith's own JavaScript SDK has an open request for one ([flagsmith-js-client#233](https://github.com/Flagsmith/flagsmith-js-client/issues/233)). This is that toolbar. It follows the API sketched in that issue, and it uses the evaluation reasons that Flagsmith added in version 2.295 to explain every flag.

## What it does

- **Every flag on the page.** Flags this page actually reads are marked, and you can filter to just those.
- **Why each flag has its value**, in plain words: "Segment: Pro members", "Set for this user", "Split test: 50% bucket", "No rule matched". It uses the `reason` Flagsmith now sends with every flag.
- **Try the other side.** Flip any flag or change its value just for you. A banner shows you're in preview, and nothing changes in Flagsmith.
- **View as anyone.** Pick a ready-made user or type any traits. Flagsmith evaluates them live with its real segments and splits, as a transient identity, so nothing is saved.
- **Compare two users.** Pick any two users and see only the flags that differ, with each one's value and reason side by side: "Priya: Segment: Pro members · Arjun: No rule matched".
- **Experiments.** See which experiment each user is in, their variant, and whether the page recorded the exposure. A page that shows a variant but never records it is flagged, because that user is never counted. While you preview, the toolbar holds events back, so test visits never count in real results.
- **Setup check.** A badge in the header catches common mistakes: a flag the page reads that doesn't exist in Flagsmith (with "did you mean"), a server-side key in the browser, flags from the cache instead of Flagsmith, missing reasons, and events tracked while `enableEvents` is off.
- **Share a preview.** Copy a link that opens the page in exactly your state: the same user and the same flag changes.
- **Report a bug.** Copy the page's flag state as a Markdown table for a GitHub issue or Jira ticket.
- **Open in Flagsmith and refresh.** Jump from any flag to it in your dashboard, and pull the latest flags without reloading. Flags that just changed in Flagsmith are highlighted.

| Compare two users | Experiments |
| --- | --- |
| ![Compare: 3 of 6 flags differ between Priya and Arjun, each with its reason](docs/images/compare.png) | ![Experiments: Kabir is in "Annual plan first" and his exposure was recorded](docs/images/experiments.png) |
| **View as** | **Setup check** |
| ![Viewing the page as Priya: Pro members and India customers segments explained](docs/images/view-as.png) | ![Setup check: the page reads winter_menu, which isn't in Flagsmith](docs/images/setup-check.png) |

## Try the demo

The demo is **Chai Shop**, a small storefront whose every section is driven by a flag, running on a self-hosted Flagsmith. You need Docker, Node 20 or newer, and pnpm.

```sh
pnpm install
pnpm flagsmith:up   # self-hosted Flagsmith 2.295.2 on http://localhost:8100
pnpm seed           # the demo project: 6 flags, 2 segments, a 50/50 split, an identity override
pnpm dev            # Chai Shop on http://localhost:5173
pnpm simulate 800   # optional: simulated visitors for the experiment, so the dashboard has results
```

Open <http://localhost:5173> and click **Flags** in the corner, or press <kbd>Shift</kbd>+<kbd>F</kbd>. Click **Sign in as Kabir** to join the pricing experiment. The shop also has one deliberate mistake for the setup check to find. The Flagsmith dashboard is at <http://localhost:8100>; log in as `demo@chai-shop.local` with the password `ChaiShop-Demo-2026!` (local demo only).

[TESTING.md](TESTING.md) walks through every feature step by step.

### The experiment

The shop runs one real A/B test on Flagsmith Experimentation, self-hosted:

- **Hypothesis:** showing the annual plan first gets more visitors to click Subscribe, because it leads with the best value.
- **Versions behind a flag:** `pricing_layout`, `monthly_first` (control) or `annual_first`, split 50/50 among identified visitors.
- **Metric:** `subscribe_clicked` events, sent by the shop's Subscribe buttons.
- **Traffic:** `pnpm simulate 800` sends 800 simulated visitors. Flagsmith decides who joins and which version each sees. The script then has visitors click Subscribe at click rates it states openly (10% for the control, 14% for annual first), so the result is Flagsmith's analysis of that behaviour.
- **Result** (in the dashboard under **Experiments**): 420 and 380 visitors; 11.0% and 15.3% clicked; annual first wins with a 94% chance to be best and +39.4% lift.

The toolbar is how you trust those numbers. It shows each user's variant, checks that the page records the exposure, and holds events back while you preview, so your own test visits never reach the results.


## Add it to your app

The npm release is on the way. Until then, build it from this repo (`pnpm build`) and use `packages/flagsmith-toolbar/dist`.

```ts
import flagsmith from '@flagsmith/flagsmith';
import FlagsmithToolbar from 'flagsmith-toolbar';

FlagsmithToolbar.init(flagsmith, {
  enabled: import.meta.env.DEV, // keep it out of production
  personas: [
    { name: 'Pro user in India', traits: { country: 'IN', plan: 'pro' } },
    { name: 'Beta tester', identifier: 'beta-tester-1' },
  ],
});

FlagsmithToolbar.show(); // or press Shift+F
FlagsmithToolbar.hide();
```

Call `init` before or after `flagsmith.init()`. It works with React (`FlagsmithProvider`), plain JavaScript, or any framework that uses the Flagsmith JS SDK. A script-tag build (`dist/index.global.js`) puts `window.FlagsmithToolbar` on the page.

To keep the toolbar out of your production bundle entirely, load it only in development:

```ts
if (import.meta.env.DEV) {
  const { default: FlagsmithToolbar } = await import('flagsmith-toolbar');
  FlagsmithToolbar.init(flagsmith, { personas });
}
```

| Option | Default | What it does |
| --- | --- | --- |
| `enabled` | `true` | Set to `false` to turn the toolbar off, for example in production |
| `personas` | `[]` | Ready-made users for the "View as" tab. Use `identifier` for a real identity, or `traits` alone for a transient one |
| `dashboardUrl`, `projectId` | | Turn on "Open in Flagsmith" links |
| `layout` | `'overlay'` | `'push'` makes room for the panel on wide screens instead of covering the page |
| `position` | `'right'` | `'left'` or `'right'` |
| `hotkey` | `'shift+f'` | Keyboard shortcut that opens and closes the panel |
| `open` | `false` | Open the panel straight away |
| `storageKey` | `'flagsmith-toolbar'` | Where your changes are saved in `localStorage` |

## How it uses Flagsmith

### Self-hosted Flagsmith

The demo runs Flagsmith 2.295.2 from [`docker/docker-compose.yml`](docker/docker-compose.yml): Postgres, the API and dashboard, the task processor, and Experimentation storing events in Postgres. The toolbar shows which instance it's connected to.

### Evaluation reasons

Since Flagsmith 2.295 and `@flagsmith/flagsmith` 12.6, every flag comes with a `reason`, such as `TARGETING_MATCH; segment=Pro members` or `SPLIT; weight=50.0`. The toolbar turns each reason into a sentence ([`src/reasons.ts`](packages/flagsmith-toolbar/src/reasons.ts)).

### Identities, traits and segments

"View as" calls the SDK's `setContext` with a transient identity and transient traits, so Flagsmith evaluates real segment rules and stores nothing. A persona with an `identifier` uses that real identity, so its identity overrides apply.

### Multivariate flags and splits

Split-test buckets are shown with their weight. Changing a value just for you drops the variant, so the app never sees a mismatched one.

### Experimentation

The seed script creates a real experiment, "Annual plan first", on the `pricing_layout` flag, measured by `subscribe_clicked` events. Self-hosted Flagsmith stores the events in its own Postgres database (a warehouse connection with `source: flagsmith_database`), and its dashboard shows the results. The shop records exposures with `useExperiment`.

The toolbar reads the `experiment` Flagsmith sends with each flag, and watches `getExperimentFlag`, `trackExposureEvent` and `trackEvent`. It shows each user's variant and whether the exposure was recorded. While you preview, it holds those events back instead of passing them to the SDK, so your test visits never reach the results.

### Management API

[`scripts/seed.mjs`](scripts/seed.mjs) builds the whole demo through the API: organisation, project, environment, flags, a multivariate flag, segments, segment overrides, an identity and an identity override. It's safe to run again.

### Dashboard links

"Open in Flagsmith" opens the flag in your dashboard, self-hosted or cloud.

## How it works

The Flagsmith JS SDK keeps its flags in `flagsmith.flags`, and `hasFeature`, `getValue` and `getAllFlags` all read from there. The toolbar replaces that field with a getter that layers your changes on top, while Flagsmith keeps writing real flags through the setter. Then it calls the SDK's own change listeners, so React hooks and `onChange` update as if Flagsmith had sent new flags. It wraps the SDK's event methods the same way, which is how it sees exposures and holds them back during a preview. `destroy()` puts everything back.

"Compare" asks Flagsmith's own endpoints for each user's flags with the client-side key your app already uses, so your page and the SDK are never touched.

The panel is a small Preact app inside a Shadow DOM, so your page's styles and the toolbar's never mix. Preact is bundled in, so it doesn't matter which framework your app uses.

## Safety

- Pass `enabled: false` in production. `enabled: import.meta.env.DEV` is a good default.
- Your changes live only in your browser. "View as" and "Compare" use transient identities, so Flagsmith stores nothing (the demo confirmed this against the API).
- While you preview, Experimentation events are held back, so they never reach your results.
- It only uses the client-side environment key your app already has.
- It never takes your app down: bad saved state is ignored, and if it can't start, it logs and steps aside.
- It works on pages with a strict Content-Security-Policy, because it doesn't need inline styles.

## Project layout

| Path | What's there |
| --- | --- |
| [`packages/flagsmith-toolbar`](packages/flagsmith-toolbar) | The toolbar library, with unit tests that run against the real Flagsmith SDK |
| [`examples/chai-shop`](examples/chai-shop) | The demo shop (React and Vite) |
| [`docker`](docker) | Self-hosted Flagsmith for local development |
| [`scripts/seed.mjs`](scripts/seed.mjs) | Seeds the demo project through the Flagsmith API |

```sh
pnpm test        # unit and controller tests, run against the real Flagsmith JS SDK
pnpm typecheck   # TypeScript, both packages
pnpm build       # library (ESM, CJS, script tag, types) and demo
pnpm e2e         # the testing guide in Chrome, Firefox, WebKit and two phones, against self-hosted Flagsmith
```

## Roadmap

- The npm release and a CDN script tag
- A browser extension, so it works on any page that uses Flagsmith
- A React Native version

## License

[MIT](LICENSE) © 2026 Yash Soni
