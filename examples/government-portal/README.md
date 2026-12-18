# Government portal example

A bilingual Amharic–English application form, of the kind a public service might publish. **The office and the form are made up**: the page says so in a banner, it has no server, and nothing typed into it leaves the browser.

- Each Ethiopic field has its own `<ethiopic-keyboard>` (the element serves the first field inside it). One button switches typing off in all of them, for people who use their system's Amharic keyboard.
- The fields for the name in Latin letters, the year and the phone number are outside any keyboard element, so they are never converted.
- Validation uses `isEthiopic` and `validateEthiopicText` from `@ethiopic/text-utils`. Problems are listed in an error summary that takes focus and links to each field. Each field gets `aria-invalid` and an error message in both languages through `aria-describedby`.
- On success the answers are shown on the page, normalized with `normalizeEthiopic`: two wordspaces (፡፡) in pasted text become a full stop (።). The year of birth is shown in Ethiopic numerals as well.
- The government-documents typography preset: 18 px body text, a line height of 1.9 for Ethiopic, upright emphasis.
- The production build's Content-Security-Policy includes `form-action 'none'`, so the form can't be submitted anywhere even if a script fails.

All messages are set with `textContent`; the page never parses HTML from strings.

```sh
pnpm exec turbo run dev --filter=@ethiopic/example-government-portal
```
