import { readFileSync, writeFileSync } from "node:fs";

import { convertText } from "@ethiopic/keyboard";
import { expect, test } from "@playwright/test";

import {
  HELP_EXAMPLES,
  HELP_NUMERALS,
  HELP_PUNCTUATION,
  HELP_TABLE,
  HELP_VOWELS,
  SOURCE_RULES,
  TABLE_SUFFIXES,
} from "../../../packages/keyboard/src/test-support/amharic-mnemonic-fixtures.js";

// Types every Amharic mnemonic fixture, and thousands of random key sequences, into KeymanWeb
// running the Geʾez Frontier Foundation's Amharic keyboard 3.3, with real key events, and
// compares the text with what the toolkit's layout types. This is step 4 of the verification
// protocol (standards/keyboard-layouts/README.md). Run `pnpm verify:keyman`: it downloads the
// two pinned files first (scripts/fetch-keyman.mjs).

const CACHE = new URL("../.cache/keyman/", import.meta.url);
const ORIGIN = "http://keyman.test";
const RANDOM_SEQUENCES = 2500;

const PAGE = `<!doctype html><meta charset="utf-8"><textarea id="field"></textarea>
<script src="/keymanweb.js"></script>
<script>
  window.ready = (async () => {
    await keyman.init({ attachType: "auto" });
    await keyman.addKeyboards({
      id: "gff_amharic",
      name: "Amharic",
      languages: { id: "am", name: "Amharic" },
      filename: "/gff_amharic-3.3.js",
    });
    await keyman.setActiveKeyboard("gff_amharic", "am");
    return keyman.getActiveKeyboard();
  })().catch((error) => "error: " + error);
</script>`;

/** Keys on a US keyboard for the characters the layout uses. */
const SYMBOL_KEYS: Readonly<Record<string, string>> = {
  " ": "Space",
  "'": "Quote",
  ":": "Shift+Semicolon",
  ";": "Semicolon",
  ",": "Comma",
  "<": "Shift+Comma",
  ">": "Shift+Period",
  "#": "Shift+Digit3",
  _: "Shift+Minus",
  "-": "Minus",
  "+": "Shift+Equal",
};

/** The key to press for a character, or null for text that is already in the field. */
function keyFor(character: string): string | null {
  if (/^[a-z]$/.test(character)) return `Key${character.toUpperCase()}`;
  if (/^[A-Z]$/.test(character)) return `Shift+Key${character}`;
  if (/^[0-9]$/.test(character)) return `Digit${character}`;
  return SYMBOL_KEYS[character] ?? null;
}

interface Sequence {
  readonly keys: string;
  readonly source: string;
}

function sequences(): Sequence[] {
  const list: Sequence[] = [];
  for (const [keys] of HELP_EXAMPLES) list.push({ keys, source: "help example" });
  for (const row of HELP_TABLE) {
    for (const key of row.slice(0, -1)) {
      for (const suffix of TABLE_SUFFIXES) {
        list.push({ keys: key + suffix, source: "help table" });
        if (suffix) list.push({ keys: key + suffix.toUpperCase(), source: "help table" });
      }
    }
  }
  for (const [keys] of [...HELP_VOWELS, ...HELP_PUNCTUATION, ...HELP_NUMERALS]) {
    list.push({ keys, source: "help table" });
  }
  for (const [keys] of SOURCE_RULES) list.push({ keys, source: "source rule" });

  // Random sequences from a fixed seed, so every run types the same ones. Vowels and repeated
  // keys are weighted up, because that is where composition happens.
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789':;,<>#_-+ ";
  const vowels = "aeiouAEIOU";
  let seed = 20261218;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const pick = (characters: string) => characters[Math.floor(random() * characters.length)] ?? "";
  for (let count = 0; count < RANDOM_SEQUENCES; count += 1) {
    const length = 1 + Math.floor(random() * 8);
    let keys = "";
    for (let index = 0; index < length; index += 1) {
      const roll = random();
      keys += roll < 0.35 ? pick(vowels) : roll < 0.45 && keys ? keys.slice(-1) : pick(alphabet);
    }
    list.push({ keys, source: "random" });
  }
  return list;
}

test("KeymanWeb with gff_amharic 3.3 and the amharic-mnemonic layout type the same text", async ({
  page,
}) => {
  const files: Readonly<Record<string, Buffer>> = {
    "/keymanweb.js": readFileSync(new URL("keymanweb.js", CACHE)),
    "/gff_amharic-3.3.js": readFileSync(new URL("gff_amharic-3.3.js", CACHE)),
  };
  const external: string[] = [];
  const missing = new Set<string>();
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== ORIGIN) {
      external.push(url.href);
      return route.abort();
    }
    if (url.pathname === "/") {
      return route.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });
    }
    const body = files[url.pathname];
    if (body) return route.fulfill({ contentType: "text/javascript", body });
    // The on-screen keyboard's stylesheets and font: not needed for physical keys.
    missing.add(url.pathname);
    return route.fulfill({ status: 404, body: "" });
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(`${ORIGIN}/`);
  const active = await page.evaluate(
    () => (window as unknown as { ready: Promise<unknown> }).ready,
  );
  expect(active).toBe("Keyboard_gff_amharic");

  const field = page.locator("#field");
  const results: { keys: string; source: string; reference: string; layout: string }[] = [];
  for (const { keys, source } of sequences()) {
    await field.evaluate((element: HTMLTextAreaElement) => {
      element.value = "";
      (window as unknown as { keyman: { resetContext(): void } }).keyman.resetContext();
    });
    await field.focus();
    for (const character of keys) {
      const key = keyFor(character);
      if (key) await page.keyboard.press(key);
      else await page.keyboard.insertText(character);
    }
    results.push({
      keys,
      source,
      reference: await field.inputValue(),
      layout: convertText(keys, { layout: "amharic-mnemonic" }),
    });
  }

  const differences = results.filter((result) => result.reference !== result.layout);
  writeFileSync(
    new URL("report.json", CACHE),
    JSON.stringify(
      {
        date: new Date().toISOString(),
        sequences: results.length,
        differences,
        missing: [...missing],
        results,
      },
      null,
      1,
    ),
  );
  process.stdout.write(`${results.length} sequences, ${differences.length} differences\n`);
  expect(external, "requests outside the test page").toEqual([]);
  expect(errors).toEqual([]);
  expect(differences).toEqual([]);
});
