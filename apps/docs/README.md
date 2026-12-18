# Documentation site

The toolkit's documentation, published at <https://hailemariyam.github.io/ethiopic-web-toolkit/>, built with [VitePress](https://vitepress.dev).

The site has almost no content of its own. [`scripts/sync.mjs`](scripts/sync.mjs) copies the guides in [docs/](../../docs), the package READMEs, the [standards](../../standards/README.md) and the contributing documents into `site/`, following the map in [`scripts/pages.mjs`](scripts/pages.mjs), and rewrites their links: links to files with a page go to that page, and other links into the repository go to GitHub. Only the home page, the introduction and getting started live in [`pages/`](pages). Edit everything else where it lives in the repository.

```sh
pnpm docs                                   # development server (from the repository root)
pnpm --filter @ethiopic/docs build          # sync, build and check links
pnpm --filter @ethiopic/docs preview        # serve the build on port 4190
```

The build fails when a link points to a missing file, page or heading. Heading ids follow GitHub's rules, so a link to a heading works on GitHub and on the site.

To add a page, add its source to `PAGES` in `scripts/pages.mjs` and an entry to the sidebar in [`.vitepress/config.ts`](.vitepress/config.ts).

## Deployment

[`.github/workflows/pages.yml`](../../.github/workflows/pages.yml) builds the site and the playground on every push to `main` and publishes both to GitHub Pages: the site at `/<repository>/` and the playground at `/<repository>/playground/`. `DOCS_BASE`, `PLAYGROUND_BASE` and `PLAYGROUND_URL` set the paths; they default to this repository's.
