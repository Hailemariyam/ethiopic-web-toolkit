# Next.js example

The App Router, rendered on the server.

- [`app/page.tsx`](app/page.tsx) is a Server Component. It formats the current year in Ethiopic numerals with `@ethiopic/text-utils`, so the HTML arrives ready to read.
- [`app/message.tsx`](app/message.tsx) is a Client Component (`"use client"`). `useEthiopicKeyboard` attaches the keyboard in the browser after hydration. The server renders the plain textarea.
- [`scripts/typography.mjs`](scripts/typography.mjs) writes `app/typography.css` from the government-documents preset before `next dev` and `next build`, so the typography is an ordinary static stylesheet with no run-time work.

Next.js collects anonymous telemetry unless `NEXT_TELEMETRY_DISABLED=1` is set; the tests and CI set it.

```sh
pnpm exec turbo run dev --filter=@ethiopic/example-next-js
```
