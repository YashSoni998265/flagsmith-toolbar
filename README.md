# Flagsmith Toolbar

[![npm](https://img.shields.io/npm/v/flagsmith-toolbar?color=6837fc&label=npm)](https://www.npmjs.com/package/flagsmith-toolbar) [![CI](https://github.com/YashSoni998265/flagsmith-toolbar/actions/workflows/ci.yml/badge.svg)](https://github.com/YashSoni998265/flagsmith-toolbar/actions/workflows/ci.yml)

**A Pro customer writes in: "My colleague has AI Insights. I don't. Is my account broken?"** Flagsmith knows why, but your app never tells you. Add one line, press <kbd>Shift</kbd>+<kbd>F</kbd>, and it does.

**[Try it live](https://yashsoni998265.github.io/flagsmith-toolbar/)**: Pulseboard on Flagsmith Cloud, with nothing to install or sign up for. Click **Flags** at the bottom right, or press <kbd>Shift</kbd>+<kbd>F</kbd>.

![Opening Flagsmith Toolbar in Pulseboard, viewing the app as Kabir, and comparing him with Priya: AI Insights is in a 50% rollout that includes him and not her](docs/images/demo.gif)

A developer toolbar for [Flagsmith](https://flagsmith.com), the open-source feature flag platform. It shows every flag your app reads, page by page, and why each one has its value. You can flip flags just for you, see your app as any user, and compare two users side by side. It checks that your experiments record their exposures and catches setup mistakes. It's built on self-hosted Flagsmith 2.295, and it works with Flagsmith Cloud too.

## Why

Flagsmith decides what each user sees, but your app never shows you. Real apps have dozens of flags: plans, betas, gradual rollouts, kill switches, config values, experiments. To answer "why does she see this and he doesn't?", you jump between the app and the dashboard, create test users, and ask a teammate to flip a flag, which changes it for everyone.

LaunchDarkly and Unleash both ship a developer toolbar for this, and Flagsmith's own JavaScript SDK has an open request for one ([flagsmith-js-client#233](https://github.com/Flagsmith/flagsmith-js-client/issues/233)). This is that toolbar. It follows the API sketched in that issue, and it uses the evaluation reasons that Flagsmith added in version 2.295 to explain every flag.

## What it does

- **Every flag your app reads, page by page.** The list starts with the flags this page reads, then the rest. It follows single-page apps as you move between pages, and each flag shows where it was read. Each flag is labelled On/off, Text, Number, JSON or Variant.
- **Why each flag has its value**, in plain words: "Segment: AI Insights rollout", "Set for this user", "Split test: 50% bucket", "No rule matched". It uses the `reason` Flagsmith now sends with every flag.
- **Try the other side.** Flip any flag, or change its value, just for you: text, numbers or JSON. A banner shows you're in preview, and nothing changes in Flagsmith.
- **View as anyone.** Pick a real customer, a ready-made persona, or type any traits. Flagsmith evaluates them live with its real segments, rollouts and splits.
- **Compare two users.** See only the flags that differ, with each user's value and reason side by side: "Priya: No rule matched · Kabir: Segment: AI Insights rollout".
- **Experiments.** See which experiment each user is in, their variant, and whether the page recorded the exposure. A page that shows a variant but never records it is flagged, because that user is never counted. While you preview, the toolbar holds events back, so your test visits never count in real results.
- **Setup check.** A badge catches common mistakes:
  - a flag the app reads that doesn't exist in Flagsmith, on any page you've visited, with a "did you mean";
  - a server-side key in the browser;
  - flags from the cache instead of Flagsmith;
  - missing reasons;
  - events tracked while `enableEvents` is off;
  - experiment variants without a key.
- **Share a preview.** Copy a link that opens the app in exactly your state: the same user and the same flag changes.
- **Report a bug.** Copy the page's flag state as a Markdown table for a GitHub issue or Jira ticket.
- **Open in Flagsmith and refresh.** Jump from any flag to it in your dashboard, and pull the latest flags without reloading. Flags that just changed in Flagsmith are highlighted.

| Compare two users | View as a customer |
| --- | --- |
| ![Compare: 2 of 29 flags differ between Priya and Kabir; ai_insights is in a rollout that includes Kabir](docs/images/compare.png) | ![Viewing Pulseboard as Kabir: AI Insights appears, and the toolbar says why](docs/images/view-as.png) |
| **Follows your app** | **Experiments** |
| ![On the Settings page, the toolbar lists the 8 flags that page reads first, then the other 21](docs/images/pages.png) | ![Billing: the signed-in user is in "Annual plan first" and the exposure was recorded](docs/images/experiments.png) |

## Try the demo

**Live:** <https://yashsoni998265.github.io/flagsmith-toolbar/> runs Pulseboard on Flagsmith Cloud's free plan. The pricing experiment and the Flagsmith dashboard are in the self-hosted setup below.

The demo is **Pulseboard**, a product-analytics app with five pages and 29 flags, running on a self-hosted Flagsmith:
- Free, Pro and Enterprise plans, decided by segments;
- AI Insights rolling out to 50% of Pro users;
- a beta program, and an early-access feature for one named customer;
- kill switches for Slack and live updates;
- text, number and JSON config values;
- three flags only Pulseboard's other apps read;
- a pricing experiment.

You need Docker, Node 20 or newer, and pnpm.

```sh
pnpm install
pnpm flagsmith:up   # self-hosted Flagsmith 2.295.2 on http://localhost:8100
pnpm seed           # the Pulseboard project, set up with the Flagsmith CLI
pnpm dev            # Pulseboard on http://localhost:5173
pnpm simulate       # optional: 3,000 simulated visitors for the pricing experiment
```

Open <http://localhost:5173> and click **Flags** in the corner, or press <kbd>Shift</kbd>+<kbd>F</kbd>. You're signed in as Aarav, on Brightpath's Free plan. Then try the support ticket:
1. **Compare** Priya Sharma with Kabir Mehta.
2. **View as** either of them.

Pulseboard also reads one flag that nobody created, for the setup check to find.

The Flagsmith dashboard is at <http://localhost:8100>. Log in as `demo@pulseboard.local` with the password `Pulseboard-Demo-2026!` (local demo only).

[TESTING.md](TESTING.md) walks through every feature step by step. Running `pnpm seed` again puts the demo back to its starting state.

### The experiment

Pulseboard runs one A/B test on Flagsmith Experimentation, self-hosted:

- **Hypothesis:** leading with the annual plan gets more Free workspaces to click Subscribe, because it shows the best value first.
- **Versions behind a flag:** `pricing_layout` is `monthly_first` (the control) or `annual_first`, split 50/50 among identified users.
- **Metrics:**
  - `subscribe_clicked`, from the Subscribe buttons, expected to go up;
  - a guardrail, `help_requested`, from "Ask us", which shouldn't go up if annual-first is clear.
- **Traffic:** each run of `pnpm simulate` sends 3,000 simulated visitors.
  - Flagsmith decides who joins and which version each one sees.
  - The script then clicks at rates it states openly: Subscribe 10% for the control and 14% for annual-first, and help 4% for both.
  - So the result is Flagsmith's analysis of that behaviour, and it's simulated traffic.
- **Result:** Flagsmith's analysis of 5,630 enrolled users, from two runs. Flagsmith left out 371 visits that an early version of the script dated before the experiment started. The dashboard's experiment page shows the primary metric. `pnpm simulate` prints both metrics, and `pnpm simulate 0` prints them without sending anyone.

  | Metric | Monthly first | Annual first | Lift, with Flagsmith's interval | Reading |
  | --- | --- | --- | --- | --- |
  | Subscribe clicks | 10.1% of 2,836 | 14.1% of 2,794 | +39.5%, from +19.5% to +59.4% | Annual first wins: the whole interval is above zero, with more than a 99% chance to be best |
  | Help requests (guardrail) | 4.2% | 4.2% | +0.6%, from −24.6% to +25.8% | No sign of harm: the rates are the same. But the interval still crosses zero, so we can't call it safe yet. Narrowing it to about ±10% would take roughly six times the traffic (about 36,000 users) |

The toolbar is how you trust those numbers. It shows each user's variant, checks that the page records the exposure, and holds events back while you preview, so your own test visits never reach the results.

## Add it to your app

```sh
npm install flagsmith-toolbar
```

```ts
import flagsmith from '@flagsmith/flagsmith';
import FlagsmithToolbar from 'flagsmith-toolbar';

FlagsmithToolbar.init(flagsmith, {
  enabled: import.meta.env.DEV, // keep it out of production
  personas: [
    { name: 'Priya (real customer)', identifier: 'priya@lumenlabs.io' },
    { name: 'Any Pro user in India', traits: { plan: 'pro', country: 'IN' } },
  ],
});

FlagsmithToolbar.show(); // or press Shift+F
FlagsmithToolbar.hide();
```

Call `init` before or after `flagsmith.init()`. It works with:
- React (`FlagsmithProvider`);
- plain JavaScript;
- any framework that uses the Flagsmith JS SDK.

No build step? The script-tag build, `https://cdn.jsdelivr.net/npm/flagsmith-toolbar@0.3.1/dist/index.global.js`, puts `window.FlagsmithToolbar` on the page. [`examples/script-tag`](examples/script-tag/index.html) shows it in a plain HTML page.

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
| `personas` | `[]` | Users for the "View as" tab. Use `identifier` for a real identity (Flagsmith uses its stored traits and overrides), or `traits` alone for a made-up user that's never saved |
| `dashboardUrl`, `projectId` | | Turn on "Open in Flagsmith" links |
| `layout` | `'overlay'` | `'push'` makes room for the panel on wide screens instead of covering the page |
| `position` | `'right'` | `'left'` or `'right'` |
| `hotkey` | `'shift+f'` | Keyboard shortcut that opens and closes the panel |
| `open` | `false` | Open the panel straight away |
| `storageKey` | `'flagsmith-toolbar'` | Where your changes are saved in `localStorage` |

While the panel is open, the toolbar sets `<html data-flagsmith-toolbar="open">`, so your app can react to it. Pulseboard uses it to label each part of the page with its flag, and to fold its sidebar.

## How it uses Flagsmith

### Self-hosted Flagsmith

The demo runs Flagsmith 2.295.2 from [`docker/docker-compose.yml`](docker/docker-compose.yml):
- Postgres;
- the API and dashboard;
- the task processor;
- Experimentation, storing its events in Postgres.

The toolbar shows which instance it's connected to.

### Flagsmith Cloud

The same toolbar works with Flagsmith Cloud. We tested the plain HTML example on a free Cloud project (`edge.api.flagsmith.com`):
- flags and their reasons;
- View as a segment;
- Compare;
- flipping a flag just for you;
- refresh.

View as and Compare saved no identities in Cloud either.

The [live demo](https://yashsoni998265.github.io/flagsmith-toolbar/) runs on Flagsmith Cloud too:
- `pnpm seed:cloud` sets up the same Pulseboard project in your Cloud organisation with the Flagsmith CLI, signed in with `pnpm exec flagsmith login`. It writes `examples/pulseboard/.env.pages`.
- Cloud's free plan has one project, so name yours: `SEED_PROJECT="My first project" pnpm seed:cloud`.
- [A GitHub Actions workflow](.github/workflows/pages.yml) builds Pulseboard with those settings and publishes it on GitHub Pages.
- On Cloud, the CLI's `evaluate --persist` saves an identity without its traits, so the seed saves the customers' traits the way the JS SDK does.

### The Flagsmith CLI

[`scripts/seed.mjs`](scripts/seed.mjs) sets up Pulseboard with Flagsmith's new CLI ([`@flagsmith/cli`](https://github.com/Flagsmith/flagsmith-cli) v2):
- `project create` and `environment create`;
- `feature create` for 29 flags, and `feature variant add` for the experiment's variant key;
- `segment create` for 8 segments;
- `flag update --segment` for every segment override, and `flag update --identifier` for an identity override;
- `evaluate --persist` to store the demo customers with their traits;
- `evaluate --js` to snapshot the signed-in user's flags, so Pulseboard's first paint never waits for the network.

The REST API covers the rest: the organisation, a short-lived admin key for the CLI, and the experiment. You can check any answer the toolbar gives from a terminal, with the environment key from `examples/pulseboard/.env.local`:

```sh
FLAGSMITH_API_URL=http://localhost:8100 FLAGSMITH_ENVIRONMENT=<key> pnpm exec flagsmith evaluate --identity kabir@lumenlabs.io
# ai_insights   on   TARGETING_MATCH; segment=AI Insights rollout
```

Other commands, like `feature create`, need an admin key. [`scripts/cli-env.mjs`](scripts/cli-env.mjs) makes one for the demo and points the CLI at it:

```sh
eval "$(node scripts/cli-env.mjs)"   # then any command, e.g. flagsmith feature create weekly_digest --enabled
node scripts/cli-env.mjs --remove    # deletes the key
```

### Segments, rollouts and identities

- **Segments:** eight of them, built from plan, country, workspace age and a beta trait. Pulseboard sends these as traits for the signed-in user.
- **Percentage rollout:** "AI Insights rollout" is a 50% split of Pro users.
- **View as:** for a real customer, the toolbar uses that identity, so its stored traits and identity overrides apply. Personas made of traits alone are evaluated as transient identities, so Flagsmith stores nothing.

### Remote config and multivariate flags

Values are typed: text (`announcement_bar`), numbers (`seat_limit`, `data_retention_days`) and JSON (`kpi_cards`), each overridden per segment. Split-test buckets are shown with their weight. Changing a value just for you drops the variant, so the app never sees a mismatched one.

### Evaluation reasons

Since Flagsmith 2.295 and `@flagsmith/flagsmith` 12.6, every flag comes with a `reason`, such as `TARGETING_MATCH; segment=Pro plan` or `SPLIT; weight=50.0`. The toolbar turns each reason into a sentence ([`src/reasons.ts`](packages/flagsmith-toolbar/src/reasons.ts)).

### Experimentation

- **The experiment:** the seed creates "Annual plan first" on `pricing_layout`, with a primary metric and a guardrail.
- **Where the data lives:** self-hosted Flagsmith stores the events in its own Postgres database, through a warehouse connection with `source: flagsmith_database`.
- **Recording exposures:** Pulseboard records them with `useExperiment`.
- **What the toolbar watches:** it reads the `experiment` Flagsmith sends with each flag, and watches `getExperimentFlag`, `trackExposureEvent` and `trackEvent`. While you preview, it holds those events back instead of passing them to the SDK.

### What we found in Flagsmith along the way

Building this surfaced four problems. We worked around each one and reported them:
- **Percentage split without a property:** creating a segment with a `PERCENTAGE_SPLIT` condition and no `property` returns a 500. The segment serializer reads `condition["property"]`, and a blank or null property is rejected with a 400. Pulseboard uses `"$.identity.key"`, which the engine hashes the same way. Reported as [Flagsmith#9152](https://github.com/Flagsmith/flagsmith/issues/9152).
- **Updating a variant:** a partial update of a multivariate option (`PATCH .../mv-options/{id}/`) returns a 500 unless every field is sent. That also breaks the CLI's `feature variant update`. Reported as [flagsmith-cli#125](https://github.com/Flagsmith/flagsmith-cli/issues/125); the server side is [Flagsmith#8073](https://github.com/Flagsmith/flagsmith/issues/8073).
- **Variant keys in the CLI:** `flagsmith feature create --variants` drops each variant's `key`, and Experimentation needs that key to count exposures. The seed adds variants with `feature variant add --key` instead. Reported as [flagsmith-cli#126](https://github.com/Flagsmith/flagsmith-cli/issues/126).
- **Guardrail metrics in the dashboard:** an experiment can have a second metric with an expected direction such as `not_increase`, and Flagsmith analyses it (the results API returns it). But the experiment page shows only the primary metric. Suggested in [Flagsmith#9153](https://github.com/Flagsmith/flagsmith/issues/9153).

## How it works

- **Reading flags:** the Flagsmith JS SDK keeps its flags in `flagsmith.flags`, and `hasFeature`, `getValue` and `getAllFlags` all read from there. The toolbar replaces that field with a getter that layers your changes on top, while Flagsmith keeps writing real flags through the setter.
- **Updating your app:** it then calls the SDK's own change listeners, so React hooks and `onChange` update as if Flagsmith had sent new flags.
- **Events:** it wraps the SDK's event methods the same way, which is how it sees exposures and holds them back during a preview.
- **Pages:** it notices page changes through `history.pushState`, `replaceState`, `popstate` and `hashchange`.
- **Clean-up:** `destroy()` puts everything back.

"Compare" asks Flagsmith's own endpoints for each user's flags, with the client-side key your app already uses, so your page and the SDK are never touched.

The panel is a small Preact app inside a Shadow DOM, so your page's styles and the toolbar's never mix. Preact is bundled in, so it doesn't matter which framework your app uses.

## Safety

- Pass `enabled: false` in production. `enabled: import.meta.env.DEV` is a good default.
- Your changes live only in your browser. "View as" and "Compare" never create users in Flagsmith (the tests check this against the API).
- While you preview, Experimentation events are held back, so they never reach your results.
- It only uses the client-side environment key your app already has. That's also the only key in this repo (`examples/pulseboard/.env.pages`, for the live demo): client-side keys are public by design. Server-side keys never appear.
- It never takes your app down. Bad saved state is ignored, and if it can't start, it logs and steps aside.
- It works on pages with a strict Content-Security-Policy, because it doesn't need inline styles.

## Project layout

| Path | What's there |
| --- | --- |
| [`packages/flagsmith-toolbar`](packages/flagsmith-toolbar) | The toolbar library, with unit tests that run against the real Flagsmith SDK |
| [`examples/pulseboard`](examples/pulseboard) | The demo app (React, React Router and Vite) |
| [`examples/script-tag`](examples/script-tag/index.html) | The smallest setup: two script tags in a plain HTML page |
| [`docker`](docker) | Self-hosted Flagsmith for local development |
| [`scripts/seed.mjs`](scripts/seed.mjs) | Sets up the demo with the Flagsmith CLI |
| [`scripts/simulate-traffic.mjs`](scripts/simulate-traffic.mjs) | Simulated visitors for the experiment |
| [`scripts/cli-env.mjs`](scripts/cli-env.mjs) | Points the Flagsmith CLI at the demo, for commands that need an admin key |

```sh
pnpm test        # 113 unit and controller tests, run against the real Flagsmith JS SDK
pnpm typecheck   # TypeScript, both packages
pnpm build       # library (ESM, CJS, script tag, types) and demo
pnpm exec playwright install   # once, to download the test browsers
pnpm e2e         # the testing guide in Chrome, Firefox, WebKit and two phones, against self-hosted Flagsmith
```

## Roadmap

- A browser extension, so it works on any page that uses Flagsmith
- A React Native version

## License

[MIT](LICENSE) © 2026 Yash Soni
