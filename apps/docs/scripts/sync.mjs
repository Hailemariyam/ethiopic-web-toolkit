// Builds the site's source directory (apps/docs/site) from the repository's Markdown: the guides
// in docs/, the package READMEs, the standards and the contributing documents, plus the pages in
// apps/docs/pages. The repository stays the single source: nothing is edited by hand in site/.
//
// Links are rewritten for the site. A link to a file that has a page goes to that page, a link
// to the playground goes to the deployed playground, and any other link into the repository goes
// to GitHub. A link to a file that doesn't exist fails the sync.

import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import { ALIASES, PAGES, PLAYGROUND_URL, REPOSITORY, SITE_PAGES_DIRECTORY } from "./pages.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const site = fileURLToPath(new URL("../site/", import.meta.url));

const pageOf = new Map([...PAGES, ...Object.entries(ALIASES)]);
/** Links into the repository that go somewhere better than GitHub on the site. */
const EXTERNAL = new Map([["apps/playground", PLAYGROUND_URL]]);

async function kind(path) {
  try {
    return (await stat(posix.join(root, path))).isDirectory() ? "tree" : "blob";
  } catch {
    return undefined;
  }
}

/** Where a link written in `source` should point on `page`. */
async function rewrite(target, source, page, problems) {
  if (/^([a-z]+:|#)/i.test(target)) return target;
  const [path, hash] = target.split(/(?=#)/);
  const resolved = posix
    .normalize(posix.join(posix.dirname(source), decodeURI(path)))
    .replace(/\/$/, "");
  if (resolved.startsWith("..")) {
    problems.push(`${source}: ${target} points outside the repository`);
    return target;
  }
  const targetPage = pageOf.get(resolved) ?? pageOf.get(`${resolved}/README.md`);
  if (targetPage !== undefined) {
    let relative = posix.relative(posix.dirname(page), targetPage);
    if (!relative.startsWith(".")) relative = `./${relative}`;
    return relative + (hash ?? "");
  }
  if (EXTERNAL.has(resolved)) return EXTERNAL.get(resolved) + (hash ?? "");
  const type = await kind(resolved);
  if (type === undefined) {
    problems.push(`${source}: ${target} doesn't exist`);
    return target;
  }
  return `${REPOSITORY}/${type}/main/${encodeURI(resolved)}${hash ?? ""}`;
}

/** Rewrites inline links and link reference definitions outside code. */
async function rewriteLinks(markdown, source, page, problems) {
  const parts = markdown.split(/(^(?:```|~~~)[^\n]*\n[\s\S]*?^(?:```|~~~)[ \t]*$)/m);
  for (let index = 0; index < parts.length; index += 2) {
    // Inline code spans are left alone too.
    const pieces = parts[index].split(/(`+[^`\n]*?`+)/);
    for (let piece = 0; piece < pieces.length; piece += 2) {
      let text = pieces[piece];
      const replacements = [];
      for (const match of text.matchAll(/\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g)) {
        replacements.push([
          match[0],
          `](${await rewrite(match[1], source, page, problems)}${match[2]})`,
        ]);
      }
      for (const match of text.matchAll(/^(\[[^\]]+\]:\s+)(\S+)/gm)) {
        replacements.push([
          match[0],
          `${match[1]}${await rewrite(match[2], source, page, problems)}`,
        ]);
      }
      for (const [from, to] of replacements) text = text.replace(from, () => to);
      pieces[piece] = text;
    }
    parts[index] = pieces.join("");
  }
  return parts.join("");
}

await rm(site, { recursive: true, force: true });
await mkdir(site, { recursive: true });
await cp(posix.join(root, SITE_PAGES_DIRECTORY), site, { recursive: true });
// The site's own pages name the playground with a placeholder, since its address is configurable.
for (const entry of await readdir(site, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
  const file = posix.join(entry.parentPath, entry.name);
  await writeFile(
    file,
    (await readFile(file, "utf8")).replaceAll("PLAYGROUND_URL", PLAYGROUND_URL),
  );
}

const problems = [];
for (const [source, page] of PAGES) {
  const markdown = await readFile(posix.join(root, source), "utf8");
  const output = posix.join(site, page);
  await mkdir(posix.dirname(output), { recursive: true });
  await writeFile(output, await rewriteLinks(markdown, source, page, problems));
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Synced ${PAGES.length} pages into apps/docs/site.`);
