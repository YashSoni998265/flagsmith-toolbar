# Testing guide

Every feature of Flagsmith Toolbar, step by step. Each step says what to do and what you should see. Allow about 20 minutes.

## 0. Set up (once)

1. Open **Docker Desktop** and wait until it says it's running.
2. In a terminal, from the repo folder:

   ```sh
   pnpm install
   pnpm flagsmith:up   # first run downloads Flagsmith, about a minute
   pnpm seed
   pnpm dev
   ```

3. `pnpm seed` should end with **Done.** and print the dashboard login. If you run it again, every line says `exists`, because it never duplicates anything.
4. Open <http://localhost:5173>.

**Expected:** the Chai & Co. shop with the headline "Fresh chai, delivered in 20 minutes." Small purple labels such as `⚑ hero_headline` mark which flag drives each section. A purple **Flags** button sits in the bottom-right corner.

To check Flagsmith itself, open <http://localhost:8100> and log in as `demo@chai-shop.local` with the password `ChaiShop-Demo-2026!`. You'll see the Chai Shop project with six flags.

## 1. Open the toolbar

1. Click **Flags**, or press <kbd>Shift</kbd>+<kbd>F</kbd>.

**Expected:**

- The panel opens on the right, and the shop moves left to make room (the demo uses `layout: 'push'`).
- The header says **Self-hosted Flagsmith · localhost:8100** with a green dot.
- A purple welcome card explains the three main features. Click **Got it**, and it won't come back.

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

   **Expected:** your changes are still there, so they survive a reload.

## 4. View as anyone

1. Open the **View as** tab and click **View as** next to **Priya · Pro member · India**.

   **Expected:**
   - The headline becomes "Welcome back, Pro member. Your next chai is on us."
   - A green **Free delivery on every order today** strip appears at the top.
   - The banner says **Viewing as Priya…**

2. Go back to the **Flags** tab.

   **Expected:** `hero_headline` says **Segment: Pro members** and `free_delivery_banner` says **Segment: India customers**. Expand one to read why.

3. View as **Arjun · Free plan · US**.

   **Expected:** the default headline and no delivery strip. `hero_headline` and `free_delivery_banner` say **No rule matched**, because they have rules but none fit him.

4. View as **Meera · Pro member · UK**.

   **Expected:** the Pro headline, but no delivery strip, because she's not in India.

5. View as **Asha · Beta tester**, a real identity.

   **Expected:**
   - The checkout shows **One-tap checkout**, and `new_checkout` says **Set for this user** (her identity override). If you still have your own `new_checkout` change from step 3, reset it first, because your change wins.
   - `pricing_layout` says **Split test: 50% bucket**, and the plans swap so **Annual** comes first with "Best value".

6. Under **Any user**, leave Identity empty, set the traits to `country=IN` and `plan=pro`, and click **View as this user**.

   **Expected:** the same result as Priya.

7. Click **Back to my view**.

   **Expected:** the original page.

8. In the Flagsmith dashboard, open **Identities**.

   **Expected:** only `asha-beta-tester`, and no `toolbar-preview-…` users. Previews are transient, so Flagsmith saved nothing.

## 5. Share a preview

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

## 6. Experimentation events

1. Click **Subscribe** on a plan, then pay in the Checkout section.
2. Open the **Events** tab.

   **Expected:** `subscribe_clicked = monthly` (or `annual`) and `checkout_completed = classic` (or `one_tap`), with the time and identity.

## 7. Leave preview

1. Click **Exit preview** on the banner.

   **Expected:** every change is cleared, you're back to your own view, and the banner disappears.

## 8. Keyboard and small screens

1. Press <kbd>Shift</kbd>+<kbd>F</kbd> twice.

   **Expected:** the panel closes, then opens.

2. Click inside the toolbar and press <kbd>Esc</kbd>.

   **Expected:** the panel closes.

3. Click the shop's **Delivery address** box and type a capital **F**.

   **Expected:** it types normally, and the toolbar doesn't toggle.

4. In Chrome DevTools, turn on the device toolbar and pick a phone.

   **Expected:** the panel becomes a bottom sheet and the banner moves to the top.

## 9. A real change in Flagsmith

1. In the dashboard, open `dark_mode` in the Development environment, turn it on, and save.
2. Reload the shop.

   **Expected:** it's dark for everyone, and the toolbar shows `dark_mode` on with **No targeting**.

3. Turn it off again in the dashboard.

## 10. Automated checks

```sh
pnpm test        # 43 unit tests, including tests against the real Flagsmith SDK
pnpm typecheck   # TypeScript, both packages
pnpm build       # the library and the demo
```

## Troubleshooting

| What you see | Fix |
| --- | --- |
| "Almost there" instead of the shop | Run `pnpm seed`. It writes `examples/chai-shop/.env.local`. |
| `pnpm flagsmith:up` fails | Make sure Docker Desktop is running. Port 8100 must be free. |
| The toolbar remembers odd changes | Click **Exit preview**, or clear the `flagsmith-toolbar` key in the browser's local storage. |
| You want a clean start | Run `pnpm flagsmith:reset` (this deletes all Flagsmith data), then `pnpm flagsmith:up` and `pnpm seed`. |
