# Testing guide

Every feature of Flagsmith Toolbar, step by step. Each step says what to do and what you should see. Allow about 30 minutes.

## 0. Set up (once)

1. Open **Docker Desktop** and wait until it says it's running.
2. In a terminal, from the repo folder:

   ```sh
   pnpm install
   pnpm flagsmith:up   # first run downloads Flagsmith, about a minute
   pnpm seed
   pnpm dev
   ```

3. `pnpm seed` should end with **Done.** and print the dashboard login. It also creates and starts the experiment "Annual plan first". If you run it again, every line says `exists`, because it never duplicates anything.
4. Open <http://localhost:5173>.

**Expected:** the Chai & Co. shop with the headline "Fresh chai, delivered in 20 minutes." Small purple labels such as `⚑ hero_headline` mark which flag drives each section. A purple **Flags** button sits in the bottom-right corner, and a **Sign in as Kabir** button sits in the header.

To check Flagsmith itself, open <http://localhost:8100> and log in as `demo@chai-shop.local` with the password `ChaiShop-Demo-2026!`. You'll see the Chai Shop project with six flags, and the running experiment under **Experiments**.

## 1. Open the toolbar

1. Click **Flags**, or press <kbd>Shift</kbd>+<kbd>F</kbd>.

**Expected:**

- The panel opens on the right, and the shop moves left to make room (the demo uses `layout: 'push'`).
- The header has a red **1 to fix** badge (step 9 explains it), a refresh button and a close button.
- Under it: **Self-hosted Flagsmith · localhost:8100** with a green dot.
- Five tabs: **Flags (6)**, **View as**, **Compare**, **Share**, **Experiments**.
- A purple welcome card explains the main features. Click **Got it**, and it won't come back.

## 2. See every flag and why

1. Look at the **Flags (6)** tab.

   **Expected:** six flags, each with a dot (used on this page), a reason badge and its value. As an anonymous visitor every reason is **No targeting**, which is correct: anonymous visitors aren't matched against segments.

2. Click **On this page**, then **Changed**, then **All**.

   **Expected:** 6, 0 and 6 flags.

3. Type `check` in the search box.

   **Expected:** only `new_checkout`. Clear the box.

4. Click the `hero_headline` row (not the switch).

   **Expected:** it expands with:

   - **Why:** "Nothing targets this flag for this user…"
   - the raw reason `STATIC`
   - a value box
   - **Open in Flagsmith** and **Copy key** buttons

5. Click **Open in Flagsmith**.

   **Expected:** a new tab opens on `hero_headline` in the Flagsmith dashboard. Log in first if it asks.

## 3. Try the other side (changes only you see)

1. Turn on the `new_checkout` switch.

   **Expected:**
   - The Checkout section changes from the 3-step form to **One-tap checkout**.
   - The row turns amber with **Changed by you**.
   - A dark banner appears at the bottom: **PREVIEW · 1 flag changed · Only you see this**.

2. Turn on `dark_mode`.

   **Expected:** the whole shop goes dark.

3. Expand `hero_headline`, replace the value with `Chai for everyone`, and click **Apply**.

   **Expected:** the headline changes at once.

4. Click **Reset to Flagsmith** in that row.

   **Expected:** the headline goes back.

5. Turn `dark_mode` off again.

   **Expected:** its change disappears by itself, because it now matches Flagsmith.

6. Close the panel (<kbd>Shift</kbd>+<kbd>F</kbd>).

   **Expected:** the **Flags** button shows a badge with the number of changed flags.

7. Open <http://localhost:5173> in a **private/incognito window**.

   **Expected:** the original shop, with no one-tap checkout. Your changes are only in your browser.

8. Back in the normal window, reload the page.

   **Expected:** your changes are still there, so they survive a reload. Click **Exit preview** on the banner before the next step.

## 4. View as anyone

1. Open the **View as** tab and click **View as** next to **Priya · Pro member · India**.

   **Expected:**
   - The headline becomes "Welcome back, Pro member. Your next chai is on us."
   - A green **Free delivery on every order today** strip appears at the top.
   - The banner says **Viewing as Priya…**

2. Go back to the **Flags** tab.

   **Expected:** `hero_headline` says **Segment: Pro members**, `free_delivery_banner` says **Segment: India customers**, and `pricing_layout` says **Split test: 50% bucket**. Expand `pricing_layout`: it names the experiment **Annual plan first** and says Priya is in it.

3. View as **Arjun · Free plan · US**.

   **Expected:** the default headline and no delivery strip. `hero_headline` and `free_delivery_banner` say **No rule matched**, because they have rules but none fit him. `pricing_layout` says **Experiment: control group** or **Split test: 50% bucket**, depending on which half of the experiment Flagsmith put him in.

4. View as **Meera · Pro member · UK**.

   **Expected:** the Pro headline, but no delivery strip, because she's not in India.

5. View as **Asha · Beta tester**, a real identity.

   **Expected:** the checkout shows **One-tap checkout**, and `new_checkout` says **Set for this user** (her identity override).

6. Under **Any user**, leave Identity empty, set the traits to `country=IN` and `plan=pro`, and click **View as this user**.

   **Expected:** the same headline and strip as Priya.

7. Click **Back to my view**.

   **Expected:** the original page.

8. In the Flagsmith dashboard, open **Identities**.

   **Expected:** only `asha-beta-tester` (and `kabir` once you've done step 7), and no `toolbar-preview-…` users. Previews are transient, so Flagsmith saved nothing.

## 5. Compare two users

1. Open the **Compare** tab.

   **Expected:** **User A** is **This page** and **User B** is Priya. After a moment: **3 of 6 flags differ between This page and Priya**, with a card for each: `free_delivery_banner`, `hero_headline` and `pricing_layout`. Each card shows both users' on/off state, value and reason.

2. Set **User A** to **Arjun** and **User B** to **Meera**.

   **Expected:** only `hero_headline` differs: Arjun **No rule matched**, Meera **Segment: Pro members**. `pricing_layout` is in **Same for both** if they landed in the same bucket, otherwise it differs too.

3. Click the swap button between the two pickers.

   **Expected:** A and B trade places.

4. Pick the same user for both.

   **Expected:** "… see the same 6 flags."

5. Check the shop.

   **Expected:** the page didn't change. Comparing never touches your page.

## 6. Share a preview

1. View as Priya and turn on `dark_mode`.
2. Open the **Share** tab and click **Copy preview link**.

   **Expected:** **Link copied**, and the link appears below the button.

3. Paste the link into a **private window**.

   **Expected:**
   - The shop opens dark, as Priya, with the Pro headline.
   - The banner says **SHARED PREVIEW**.
   - The `#flagsmith-toolbar=…` part disappears from the address bar.

4. Back in the normal window, click **Copy bug report** and paste it into a GitHub issue (Preview tab) or any Markdown viewer.

   **Expected:** the page, Flagsmith instance, user, your changes, and a table of every flag with its state, value and reason.

5. Click **Exit preview**.

## 7. Experiments

1. Open the **Experiments** tab while signed out.

   **Expected:** "Flagsmith only puts identified users into experiments…". The plans section in the shop says signed-in customers are split 50/50.

2. Click **Sign in as Kabir** in the shop's header.

   **Expected:**
   - The green delivery strip appears (Kabir is in India).
   - The Experiments tab shows **Annual plan first**: `pricing_layout`, in the experiment, the plan order he sees, and a green tick: **Exposure recorded at …, so this visit counts.**
   - The events list shows an **Exposure** for `pricing_layout` from `kabir`.

3. Click **Subscribe** on a plan.

   **Expected:** an **Event** `subscribe_clicked = monthly` (or `annual`) from `kabir`.

4. Wait 5 seconds. In the dashboard, open **Experiments**, then **Annual plan first**, and click **Refresh** under Results.

   **Expected:** Kabir's visit is counted. Results can take a minute: the task processor works them out.

5. In the toolbar, view as **Priya**, then open **Experiments**.

   **Expected:**
   - A blue note: you're previewing, so events are held back.
   - Priya's card says **Exposure held back … so this visit isn't counted.**
   - Click **Subscribe**: the new event is marked **held back: preview**, with a dashed border.

6. Refresh the results in the dashboard again.

   **Expected:** the count didn't go up for Priya's visit.

7. Click **Exit preview**, then **Sign out** in the shop.

8. In a terminal, run `pnpm simulate 800`.

   **Expected:** 800 simulated visitors, split roughly half and half by Flagsmith. The script prints how many of each clicked Subscribe, then Flagsmith's analysis. In the dashboard's experiment page, **Results** shows the users enrolled, the winning variation, its chance to be best and the lift. Flagsmith allows a manual refresh every few minutes, so if the numbers haven't moved, click **Refresh** a little later.

## 8. Refresh after a change in Flagsmith

1. Keep the toolbar open on the **Flags** tab.
2. In the dashboard, open `chai_of_the_day` in the Development environment, change its value to `Masala chai`, and save.
3. Click the refresh button in the toolbar's header (the circular arrows).

   **Expected:**
   - A blue line: **Updated: the highlighted flags changed in Flagsmith.**
   - The `chai_of_the_day` row flashes blue with **Changed in Flagsmith**.
   - The shop's "Chai of the day" card shows **Masala chai**, without a page reload.

4. Click refresh again.

   **Expected:** **Up to date: nothing changed in Flagsmith.**

5. Set the value back to `Kashmiri kahwa` in the dashboard.

## 9. Setup check

1. Click the red **1 to fix** badge.

   **Expected:** a **Setup check** card:
   - **This page reads "winter_menu", which isn't in Flagsmith.** The shop's code reads a flag nobody created, a deliberate mistake in the demo.
   - A tip: **No user is identified** (it disappears once you sign in or view as someone).

2. In the dashboard, create a flag named `winter_menu` in the Chai Shop project, turned **on** in Development.
3. Click the toolbar's refresh button.

   **Expected:** a **Winter specials** section appears in the shop, the badge turns green, **Setup OK**, and the card says no problems were found.

4. Delete the `winter_menu` flag in the dashboard afterwards if you want the demo back to its starting state.

## 10. Leave preview

1. Make a change or view as someone, then click **Exit preview** on the banner.

   **Expected:** every change is cleared, you're back to your own view, and the banner disappears.

## 11. Keyboard and small screens

1. Press <kbd>Shift</kbd>+<kbd>F</kbd> twice.

   **Expected:** the panel closes, then opens.

2. Click inside the toolbar and press <kbd>Esc</kbd>.

   **Expected:** the panel closes.

3. Click the shop's **Delivery address** box and type a capital **F**.

   **Expected:** it types normally, and the toolbar doesn't toggle.

4. In Chrome DevTools, turn on the device toolbar and pick a phone.

   **Expected:** the panel becomes a bottom sheet and the banner moves to the top.

## 12. Automated checks

```sh
pnpm test        # unit tests, including tests against the real Flagsmith SDK
pnpm typecheck   # TypeScript, both packages
pnpm build       # the library and the demo
```

## Troubleshooting

| What you see | Fix |
| --- | --- |
| "Almost there" instead of the shop | Run `pnpm seed`. It writes `examples/chai-shop/.env.local`. |
| `pnpm flagsmith:up` fails | Make sure Docker Desktop is running. Port 8100 must be free. |
| The toolbar remembers odd changes | Click **Exit preview**, or clear the `flagsmith-toolbar` key in the browser's local storage. |
| The dashboard's experiment results stay empty | Events are sent every 3 seconds; click **Refresh** under Results and give the task processor a minute. |
| You want a clean start | Run `pnpm flagsmith:reset` (this deletes all Flagsmith data), then `pnpm flagsmith:up` and `pnpm seed`. |
