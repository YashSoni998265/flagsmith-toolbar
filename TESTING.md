# Testing guide

Every feature of Flagsmith Toolbar, step by step, on the Pulseboard demo. Each step says what to do and what you should see. Allow about 30 minutes.

## 0. Set up (once)

1. Open **Docker Desktop** and wait until it says it's running.
2. In a terminal, from the repo folder:

   ```sh
   pnpm install
   pnpm flagsmith:up   # first run downloads Flagsmith, about a minute
   pnpm seed
   pnpm dev
   ```

3. Check the seed's output.
   - **What it does:** `pnpm seed` uses the Flagsmith CLI to create the Pulseboard project: 29 flags, 8 segments, the overrides and three customers. It also starts the experiment "Annual plan first".
   - **What you should see:** it ends with **Done.** and prints the dashboard login.
   - **Running it again:** every flag goes back to its starting state, and nothing is ever duplicated.
4. Open <http://localhost:5173>.

**Expected:**
- Pulseboard's **Overview**, with a teal announcement bar ("New: funnels now support up to 10 steps.") and a dark sidebar.
- You're signed in as **Aarav Shah**, on Brightpath's **Free plan**.
- A purple **Flags** button sits in the bottom-right corner.

To check Flagsmith itself, open <http://localhost:8100> and log in as `demo@pulseboard.local` with the password `Pulseboard-Demo-2026!`. You'll see the Pulseboard project with 29 flags, 8 segments and the running experiment under **Experiments**.

## 1. Pulseboard itself

1. Reload the page a few times.

   **Expected:** Pulseboard appears at once, with no loading screen. It starts from the flags of your last visit (or, the first time, from a snapshot that `pnpm seed` made with `flagsmith evaluate --js`), then refreshes them from Flagsmith in the background.

2. Click **Reports**, **Team**, **Billing**, **Settings** and **Overview** in the sidebar.

   **Expected:** each page opens instantly, without a reload, and starts at the top.

3. On the overview, scroll down.

   **Expected:** only the main area scrolls. The sidebar stays where it is, and everything in it is visible, down to **Chat with support** and **Collapse**.

4. Click **Collapse** at the bottom of the sidebar.

   **Expected:** the sidebar folds to icons. Reload the page: it stays folded. Click the same button again to open it.

## 2. Open the toolbar

1. Click **Flags**, or press <kbd>Shift</kbd>+<kbd>F</kbd>.

**Expected:**

- The panel opens on the right. The app moves left to make room, and its sidebar folds to icons (unless you chose to keep it open with the sidebar's button).
- Small purple labels such as `⚑ kpi_cards` and `⚑ chart_style` appear on the page. Each one names the flag behind that part, and they disappear when the toolbar closes.
- The header has a red **1 to fix** badge (step 11 explains it), a refresh button and a close button.
- Under it: **Self-hosted Flagsmith · localhost:8100** with a green dot.
- Five tabs: **Flags (29)**, **View as**, **Compare**, **Share**, **Experiments**.
- A purple welcome card explains the main features. Click **Got it**, and it won't come back.

## 3. See every flag and why

1. Look at the **Flags (29)** tab.

   **Expected:**
   - Two groups: **On this page 10**, then **Other flags 19**.
   - Each flag has a type (On/off, Text, Number, JSON or Variant), a reason and its value. For Aarav:
     - `onboarding_checklist` says **Segment: New workspaces**: his workspace is 5 days old.
     - `data_retention_days` says **No rule matched**: only Pro and Enterprise have rules, so Free keeps the default of 30.

2. Click **On this page**, then **Changed**, then **All**.

   **Expected:** 10, 0 and 29 flags.

3. Type `csv` in the search box.

   **Expected:** only `csv_export`. Clear the box.

4. Click the `chart_style` row (not the switch).

   **Expected:** it expands with:

   - **Why:** "Nothing targets this flag for this user…"
   - the raw reason `STATIC`
   - a value box
   - **Read on: /**
   - **Open in Flagsmith** and **Copy key** buttons

5. Click **Open in Flagsmith**.

   **Expected:** a new tab opens on `chart_style` in the Flagsmith dashboard. Log in as `demo@pulseboard.local` if it asks. If it says you don't have permission, the dashboard is logged in as a different Flagsmith account: log out (**Account**, then **Logout**) and log in as `demo@pulseboard.local`.

## 4. Follow the app from page to page

1. Click **Settings** in Pulseboard's sidebar.

   **Expected:**
   - The toolbar now shows **On this page 8**: `announcement_bar`, `api_rate_limit`, `command_palette`, `dark_mode`, `eu_data_residency`, `slack_integration`, `support_chat` and `webhooks_v2`.
   - It also shows **Other flags 21**.
   - The Slack integration says **Temporarily unavailable**, because its kill switch is off.

2. Open `kpi_cards`.

   **Expected:** **Read on: /**. You read it on the overview, not here.

3. Open `mobile_offline_sync`.

   **Expected:** **Not read on any page yet**. Only Pulseboard's mobile app reads it.

4. Click **Overview** in the sidebar.

## 5. Try the other side (changes only you see)

1. Turn on the `ai_insights` switch.

   **Expected:**
   - An **AI Insights** card appears at the top of the overview.
   - The row turns amber with **Changed by you**.
   - A dark banner appears at the bottom: **PREVIEW · 1 flag changed · Only you see this**.

2. Turn on `dark_mode`.

   **Expected:** the whole app goes dark.

3. Expand `chart_style`, replace `area` with `bar`, and click **Apply**.

   **Expected:** the main chart turns into weekly bars. Click **Reset to Flagsmith**.

4. Expand `kpi_cards`, replace the value with `["sessions","avg_session"]`, and click **Apply**.

   **Expected:** the key numbers become **Sessions** and **Avg. session**. Click **Reset to Flagsmith**.

5. Turn `dark_mode` off again.

   **Expected:** its change disappears by itself, because it now matches Flagsmith.

6. Close the panel (<kbd>Shift</kbd>+<kbd>F</kbd>).

   **Expected:** the **Flags** button shows a badge with the number of changed flags.

7. Open <http://localhost:5173> in a **private/incognito window**.

   **Expected:** no AI Insights. Your changes are only in your browser.

8. Back in the normal window, reload the page.

   **Expected:** your changes are still there, so they survive a reload. Click **Exit preview** on the banner before the next step.

## 6. View as anyone

1. Open the **View as** tab and click **View as** next to **Priya Sharma · Lumen Labs**, a real customer stored in Flagsmith.

   **Expected:**
   - The onboarding checklist disappears.
   - **90D** unlocks in the date range: Pro keeps 90 days.
   - There's no AI Insights card.
   - The banner says **Viewing as Priya Sharma · Lumen Labs**.

2. Go back to the **Flags** tab.

   **Expected:** `ai_insights` says **No rule matched**, and `data_retention_days` says **Segment: Pro plan** with the value 90.

3. View as **Kabir Mehta · Lumen Labs**, Priya's colleague: the same plan, the same company.

   **Expected:** the **AI Insights** card appears, and `ai_insights` says **Segment: AI Insights rollout**.

4. View as **Asha Rao · Beta tester**, then open **Reports**.

   **Expected:**
   - The new report builder, marked **Early access**, and `report_builder_v2` says **Set for this user** (her identity override).
   - **Export CSV** downloads `signup-funnel.csv`, because she's on Pro.
   - On **Settings**, the webhooks are the new ones: `webhooks_v2` says **Segment: Beta program**.

5. View as **Meera · Enterprise · Germany** and open **Team**.

   **Expected:** **SAML 2.0 with Okta** is active and the audit log is visible. On **Settings**, the **European Union** region can be picked. On the overview, **1Y** unlocks.

6. View as **Arjun · Free plan · US** and open **Billing**.

   **Expected:** no **UPI AutoPay**, which is only for customers in India.

7. Under **Any user**, leave Identity empty, set the traits to `plan=enterprise` and `country=DE`, and click **View as this user**.

   **Expected:** the same as Meera.

8. Click **Back to my view**.

   **Expected:** Aarav's Free plan again.

9. In the Flagsmith dashboard, open **Identities**.

   **Expected:**
   - Present: `aarav@brightpath.dev` (the signed-in user) and the three seeded customers.
   - Absent: any `toolbar-preview-…` users. Previews of made-up users are transient, so Flagsmith saved nothing.

## 7. Compare two users: the support ticket

The ticket: Priya says her colleague Kabir has AI Insights and she doesn't.

1. Open the **Compare** tab.

   **Expected:**
   - **User A** is **This page** and **User B** is Priya.
   - It says "… flags differ between This page and Priya Sharma": Aarav is on Free and Priya on Pro.
   - `data_retention_days` shows **No rule matched** against **Segment: Pro plan**.

2. Set **User A** to **Priya Sharma · Lumen Labs** and **User B** to **Kabir Mehta · Lumen Labs**.

   **Expected:**
   - `ai_insights` differs. Priya: **Off**, **No rule matched**. Kabir: **On**, **Segment: AI Insights rollout**.
   - The answer: AI Insights is rolling out to 50% of Pro users, and Kabir is in that half.
   - `pricing_layout` may differ too, if the pricing experiment put them in different groups.

3. Click the swap button between the two pickers.

   **Expected:** A and B trade places.

4. Pick the same user for both.

   **Expected:** "… see the same 29 flags."

5. Check Pulseboard.

   **Expected:** the page didn't change. Comparing never touches your page.

## 8. Share a preview

1. View as Kabir, and turn on `dark_mode`.
2. Open the **Share** tab and click **Copy preview link**.

   **Expected:** **Link copied**, and the link appears below the button.

3. Paste the link into a **private window**.

   **Expected:**
   - Pulseboard opens dark, as Kabir, with AI Insights.
   - The banner says **SHARED PREVIEW**.
   - The `#flagsmith-toolbar=…` part disappears from the address bar.

4. Back in the normal window, click **Copy bug report** and paste it into a GitHub issue (Preview tab) or any Markdown viewer.

   **Expected:** the page, Flagsmith instance, user, your changes, and a table of every flag with its state, value and reason.

5. Click **Exit preview**.

## 9. Experiments

1. Open **Billing** in Pulseboard, then the toolbar's **Experiments** tab.

   **Expected:**
   - **Annual plan first** is shown for `pricing_layout`. Aarav is in the experiment, with the plan order he sees.
   - There's a green tick: **Exposure recorded at …, so this visit counts.**
   - The events list shows an **Exposure** for `pricing_layout` from `aarav@brightpath.dev`.

2. Click **Subscribe** on the Pro plan, then **Ask us** under the plans.

   **Expected:** an **Event** `subscribe_clicked = monthly` (or `annual`), then `help_requested`, both from `aarav@brightpath.dev`.

3. Wait 5 seconds. In the dashboard (<http://localhost:8100>, organisation **Pulseboard**), click **Experiments** in the left sidebar, then **Annual plan first**. Scroll to **Results** and click **Refresh** on its right.

   **Expected:**
   - Within about a minute, the page updates by itself: the **As of** time under **Conversions over time** moves to now (shown in UTC). Flagsmith's task processor works the results out in the background.
   - **Users enrolled** goes up only for someone new. Aarav is counted once, however many times he visits.

4. In the toolbar, view as **Priya**, and stay on **Billing**.

   **Expected:**
   - A blue note: you're previewing, so events are held back.
   - Priya's card says **Exposure held back … so this visit isn't counted.**
   - Click **Subscribe**: the new event is marked **held back: preview**, with a dashed border.

5. Click **Exit preview**.
6. In a terminal, run `pnpm simulate`.

   **Expected:**
   - 3,000 simulated visitors, split about half and half by Flagsmith.
   - The script prints how many of each version clicked Subscribe and asked for help, then Flagsmith's analysis.
   - In the dashboard's experiment page, **Results** shows Subscribe clicks, with the users enrolled, the winning variation, its chance to be best and the lift. **Analysis** shows the credible interval.
   - The Help requests guardrail is analysed too, but the dashboard doesn't show it yet. The script prints it, and `pnpm simulate 0` prints the analysis again without sending anyone.
   - Flagsmith allows a manual refresh only every few minutes, so if the numbers haven't moved, click **Refresh** a little later.

## 10. Refresh after a change in Flagsmith

1. Keep the toolbar open on the **Flags** tab.
2. In the dashboard, open `announcement_bar` in the Development environment, change its value to `Scheduled maintenance on Sunday at 02:00 UTC.`, and save.
3. Click the refresh button in the toolbar's header (the circular arrows).

   **Expected:**
   - A blue line: **Updated: the highlighted flags changed in Flagsmith.**
   - The `announcement_bar` row flashes blue with **Changed in Flagsmith**.
   - Pulseboard's announcement bar shows the new text, without a page reload.

4. Click refresh again.

   **Expected:** **Up to date: nothing changed in Flagsmith.**

5. Set the value back to `New: funnels now support up to 10 steps.`, or run `pnpm seed`.

## 11. Setup check

The toolbar spots mistakes in how an app uses Flagsmith. Pulseboard has one on purpose: its Overview page reads a flag called `weekly_digest` that was never created in Flagsmith.

**See the problem** (in Pulseboard, <http://localhost:5173>)

1. If the toolbar is closed, open it: click **Flags** at the bottom right of the page, or press <kbd>Shift</kbd>+<kbd>F</kbd>.
2. In the toolbar's top row, click the red **1 to fix** badge, next to the refresh (↻) and close (✕) buttons.

   **Expected:** a **Setup check** card: **This app reads "weekly_digest" (on /), which isn't in Flagsmith.** "/" is the Overview page.

3. Click **Settings** in Pulseboard's left sidebar.

   **Expected:** the problem is still listed. The toolbar remembers what every page you've visited reads.

**Fix it in Flagsmith** (the dashboard, <http://localhost:8100>)

4. Open <http://localhost:8100> in a new browser tab. The top-left corner should say **Pulseboard / Pulseboard**. If it doesn't, click it and pick **Pulseboard**.
5. In the left sidebar, under **Development**, click **Features**.
6. Click the purple **Create Feature** button at the top right.
7. A **New Feature** panel slides in from the right. In it:
   - type `weekly_digest` in the first box, **ID / Name**;
   - click the **Enabled by default** switch just below, so it turns purple;
   - leave everything else as it is, and click **Create Feature** at the bottom right of the panel.

   **Expected:** the panel closes, and `weekly_digest` is in the list of features.

**Check that the toolbar sees the fix** (back in Pulseboard)

8. Go back to the Pulseboard tab and click **Overview** in its left sidebar.
9. Click the toolbar's refresh button: the circle of two arrows (↻) in its top row.

   **Expected:**
   - a **Get this dashboard every Monday** card appears on the Overview;
   - the badge turns green and says **Setup OK**;
   - the Setup check card says **No problems found with how this page uses Flagsmith.**

**Put the demo back** (in a terminal)

10. In VS Code, open **Terminal → New Terminal** and run these two lines:

    ```sh
    cd ~/Toggle/flagsmith-toolbar
    pnpm seed
    ```

    **Expected:** after about a minute, it ends with **Done.** It deletes `weekly_digest` and resets every flag, so the deliberate mistake is back for next time. The experiment's results aren't touched.

11. Reload Pulseboard (<kbd>⌘</kbd>+<kbd>R</kbd>).

    **Expected:** the badge says **1 to fix** again.

## 12. Leave preview

1. Make any change in the toolbar. For example:
   - on the **Flags** tab, click the switch next to `dark_mode`; or
   - on the **View as** tab, click **View as** next to **Priya Sharma · Lumen Labs**.

   **Expected:** a bar appears at the bottom of the page: **PREVIEW · … · Only you see this · Exit preview**.

2. Click **Exit preview** at the right end of that bar.

   **Expected:** every change is cleared, you're back to your own view (Aarav, light theme), and the bar disappears.

## 13. Keyboard and small screens

1. Click an empty part of Pulseboard's page (not the toolbar), then press <kbd>Shift</kbd>+<kbd>F</kbd> twice.

   **Expected:** the toolbar closes, then opens again.

2. Click the toolbar's title, **Flagsmith Toolbar**, then press <kbd>Esc</kbd>.

   **Expected:** the toolbar closes. Press <kbd>Shift</kbd>+<kbd>F</kbd> to open it again.

3. Click **Search or jump to…** in Pulseboard's top bar (or press <kbd>⌘</kbd>+<kbd>K</kbd>), then type a capital **F** (<kbd>Shift</kbd>+<kbd>F</kbd>).

   **Expected:** the F appears in Pulseboard's search box, and the toolbar doesn't open or close. Press <kbd>Esc</kbd> to close the search.

4. See the phone layout, in Google Chrome:
   - press <kbd>⌘</kbd>+<kbd>⌥</kbd>+<kbd>I</kbd> (Command+Option+I) to open DevTools;
   - press <kbd>⌘</kbd>+<kbd>⇧</kbd>+<kbd>M</kbd> (Command+Shift+M) to show the page at a device's size;
   - in the bar that appears above the page, open the first menu (**Dimensions**) and pick a phone, such as **iPhone 12 Pro**;
   - if the toolbar is closed, tap **Flags** at the bottom right.

   **Expected:** the toolbar fills the bottom of the screen, like a phone's sheet. If a preview bar is showing, it moves to the top. To go back, press <kbd>⌘</kbd>+<kbd>⇧</kbd>+<kbd>M</kbd> again, then <kbd>⌘</kbd>+<kbd>⌥</kbd>+<kbd>I</kbd> to close DevTools.

## 14. Automated checks (optional)

These run all the tests by themselves; you don't click anything. In VS Code's terminal:

```sh
cd ~/Toggle/flagsmith-toolbar
pnpm test        # unit tests: about 10 seconds, ends with "113 passed"
pnpm typecheck   # checks the TypeScript: ends without errors
pnpm build       # builds the library and the demo
pnpm exec playwright install   # the first time only: downloads the test browsers, a few minutes
pnpm e2e         # this guide, automated in Chrome, Firefox, WebKit and two phones: about 4 minutes, no windows open, ends with "131 passed"
```

`pnpm e2e` needs Pulseboard and Flagsmith running, as in step 0.

## Troubleshooting

| What you see | Fix |
| --- | --- |
| The sidebar stays folded, or stays open, when the toolbar opens | You chose that with the sidebar's Collapse button, and Pulseboard remembers it. Click it again. |
| "You do not have permission to view this project" in the dashboard | The dashboard is logged in as another Flagsmith account. Log out, then log in as `demo@pulseboard.local` with `Pulseboard-Demo-2026!`. |
| "Almost there" instead of Pulseboard | Run `pnpm seed`. It writes `examples/pulseboard/.env.local`. |
| `pnpm flagsmith:up` fails | Make sure Docker Desktop is running. Port 8100 must be free. |
| The demo isn't in its starting state | Run `pnpm seed` again. It resets every flag and removes `weekly_digest`. |
| The toolbar remembers odd changes | Click **Exit preview**, or clear the `flagsmith-toolbar` key in the browser's local storage. |
| The dashboard's experiment results stay empty | Events are sent every 3 seconds; click **Refresh** under Results and give the task processor a minute. |
| You want a clean start | Run `pnpm flagsmith:reset` (this deletes all Flagsmith data), then `pnpm flagsmith:up` and `pnpm seed`. |
