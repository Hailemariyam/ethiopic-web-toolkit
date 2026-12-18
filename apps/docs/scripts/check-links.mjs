// Checks every link between the built pages, anchors included: VitePress reports links to
// missing pages, but not links to headings that don't exist (GitHub and VitePress make heading
// ids differently, so a link that works on GitHub can break on the site).

import { readdir, readFile } from "node:fs/promises";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import { BASE } from "./pages.mjs";

const dist = fileURLToPath(new URL("../.vitepress/dist/", import.meta.url));

const pages = new Map();
for (const entry of await readdir(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
  const file = posix.relative(dist, posix.join(entry.parentPath, entry.name));
  const html = await readFile(posix.join(dist, file), "utf8");
  // Only the article: the navigation and sidebar are the theme's.
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
  pages.set(file, { html, ids });
}

/** The built file a site path is served from, with cleanUrls. */
function fileOf(path) {
  const relative = decodeURI(path.slice(BASE.length));
  if (relative === "" || relative.endsWith("/")) return `${relative}index.html`;
  return relative.endsWith(".html") ? relative : `${relative}.html`;
}

const problems = [];
for (const [file, { html }] of pages) {
  const content = html.match(/<main[\s\S]*<\/main>/)?.[0] ?? "";
  for (const [, href] of content.matchAll(/<a [^>]*href="([^"]+)"/g)) {
    if (/^[a-z]+:/i.test(href) && !href.startsWith("/")) continue;
    const url = new URL(href.replaceAll("&amp;", "&"), `https://site${BASE}${file}`);
    if (url.host !== "site" || !url.pathname.startsWith(BASE)) continue;
    const target = fileOf(url.pathname);
    const page = pages.get(target);
    if (page === undefined) {
      // Files the site serves as they are, such as the favicon.
      if (!/\.[a-z0-9]+$/i.test(target) || target.endsWith(".html"))
        problems.push(`${file}: ${href} has no page`);
      continue;
    }
    const id = decodeURIComponent(url.hash.slice(1));
    if (id !== "" && !page.ids.has(id)) problems.push(`${file}: ${href} has no heading #${id}`);
  }
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Checked the links of ${pages.size} pages.`);
