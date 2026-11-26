# flagsmith-toolbar

A developer toolbar for [Flagsmith](https://flagsmith.com). See every flag on the page and why it has its value, flip flags just for you, preview your app as any user, compare two users, check that your experiments record their exposures, and catch common setup mistakes.

```ts
import flagsmith from '@flagsmith/flagsmith';
import FlagsmithToolbar from 'flagsmith-toolbar';

FlagsmithToolbar.init(flagsmith, { enabled: import.meta.env.DEV });
```

Press <kbd>Shift</kbd>+<kbd>F</kbd> to open it. Reasons need Flagsmith 2.295+ and `@flagsmith/flagsmith` 12.6+.

Full documentation and a self-hosted demo: <https://github.com/YashSoni998265/flagsmith-toolbar>

MIT © 2026 Yash Soni
