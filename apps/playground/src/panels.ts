import type { LanguageDefinition } from "@ethiopic/core";
import { BUILT_IN_LANGUAGES, UNICODE_VERSION } from "@ethiopic/core";
import type { FontFamily, LicenseClass, WebFontFamily } from "@ethiopic/fonts";
import {
  canSelfHost,
  classifyLicense,
  createAttribution,
  createFontFaces,
  createFontStack,
  createGoogleFontsUrl,
  ETHIOPIC_SYSTEM_FALLBACKS,
  getFontsourceImports,
} from "@ethiopic/fonts";
import type { Child } from "./dom.js";
import { externalLink, h, uniqueId } from "./dom.js";

const LICENSE_CLASS_TEXT: Record<LicenseClass, { label: string; detail: string }> = {
  redistributable: { label: "Redistributable", detail: "You may host and ship the font files." },
  "attribution-required": {
    label: "Attribution required",
    detail: "Keep the copyright notice and licence with the files.",
  },
  "modification-permitted": {
    label: "Modification permitted",
    detail: "You may subset or convert it; modified versions stay under the same licence.",
  },
  "use-only": {
    label: "Use only",
    detail: "Use the copy installed on the device; don't redistribute it.",
  },
  "permission-required": {
    label: "Permission required",
    detail: "Anything beyond the licence needs the vendor's permission.",
  },
};

export const CATEGORY_LABELS: Record<string, string> = {
  "sans-serif": "Sans-serif",
  serif: "Serif",
  display: "Display",
  decorative: "Decorative",
  traditional: "Traditional",
  handwriting: "Handwriting",
  monospace: "Monospace",
};

function languageName(id: string): string {
  const language: LanguageDefinition | undefined = BUILT_IN_LANGUAGES.find(
    (entry) => entry.id === id,
  );
  if (!language) return id;
  return language.nativeName ? `${language.name} (${language.nativeName})` : language.name;
}

function genericFamily(font: FontFamily): string {
  if (font.kind === "system") return "sans-serif";
  return font.category === "serif"
    ? "serif"
    : font.category === "monospace"
      ? "monospace"
      : "sans-serif";
}

/** The CSS font stack the playground recommends: the font, then installed Ethiopic fonts. */
export function recommendedStack(font: FontFamily): string {
  return createFontStack([font, ...ETHIOPIC_SYSTEM_FALLBACKS, genericFamily(font)]);
}

function row(term: string, ...description: Child[]): HTMLElement[] {
  return [h("dt", { text: term }), h("dd", {}, description)];
}

function fontVersion(font: WebFontFamily): string | undefined {
  return font.files?.[0]?.version.match(/^Version (\d+\.\d+)/)?.[1];
}

function weightSummary(font: WebFontFamily): string {
  const axis = font.axes.find((entry) => entry.tag === "wght");
  if (axis) return `${axis.min} to ${axis.max}, any value (variable)`;
  return font.weights.join(", ");
}

export function detailsPanel(font: FontFamily): HTMLElement {
  const list = h("dl", { class: "details" });
  if (font.kind === "system") {
    list.append(
      ...row("Vendor", font.vendor),
      ...row(
        "Installed with",
        h(
          "ul",
          { class: "plain-list" },
          font.installs.map((install) =>
            h("li", {
              text: `${install.platform}: “${install.family}”, weights ${install.weights.join(", ")} (${
                install.availability === "default"
                  ? "installed by default"
                  : install.availability === "optional"
                    ? "optional download"
                    : "listed by the vendor"
              })${install.note ? `. ${install.note}` : ""}`,
            }),
          ),
        ),
      ),
      ...row(
        "Coverage",
        "Not measured: the toolkit can only measure fonts whose files it may download.",
      ),
    );
  } else {
    const coverage = font.coverage;
    const fontsource = font.distribution?.fontsource?.measured;
    list.append(
      ...row("Category", CATEGORY_LABELS[font.category] ?? font.category),
      ...row("Designers", font.designers.join(", ")),
      ...row("Weights", weightSummary(font)),
      ...row(
        "Axes",
        font.axes.length > 0
          ? font.axes
              .map((axis) => `${axis.tag} ${axis.min}–${axis.max} (default ${axis.default})`)
              .join(", ")
          : "None (static font)",
      ),
      ...row("Styles", font.styles.join(", ")),
      ...row("Formats", font.formats.join(", ")),
      ...row("Version", fontVersion(font) ?? "Unknown"),
      ...row(
        "Languages",
        font.languages && font.languages.length > 0
          ? font.languages.map(languageName).join(", ")
          : "None measured",
      ),
      ...(coverage
        ? row(
            "Ethiopic coverage",
            `${coverage.covered} of ${coverage.total} assigned characters (Unicode ${UNICODE_VERSION})`,
            coverage.unassignedMapped > 0
              ? h("p", {
                  class: "note",
                  text: `Also maps ${coverage.unassignedMapped} code points Unicode hasn't assigned. Text shouldn't use them: they may mean something else in a later Unicode version.`,
                })
              : null,
          )
        : []),
      ...(fontsource
        ? row(
            "Fontsource subsets",
            `Together they keep ${fontsource.droppedEthiopic === 0 ? "every" : "all but " + fontsource.droppedEthiopic} Ethiopic character${fontsource.droppedEthiopic === 0 ? "" : "s"} of the original` +
              (fontsource.droppedOther > 0
                ? ` and drop ${fontsource.droppedOther} others (spaces, symbols, other scripts).`
                : "."),
          )
        : []),
      ...(font.source ? row("Project", externalLink(font.source.repository)) : []),
    );
  }
  const references = font.verification?.references ?? [];
  if (references.length > 0) {
    list.append(
      ...row(
        "Checked",
        `${font.verification?.checkedAt} against:`,
        h(
          "ul",
          { class: "plain-list references" },
          references.map((url) => h("li", {}, [externalLink(url)])),
        ),
      ),
    );
  }
  return list;
}

export function licensePanel(font: FontFamily): HTMLElement {
  const license = font.license;
  const classes = classifyLicense(license);
  const reserved = license.reservedFontNames;
  return h("div", { class: "license" }, [
    h("p", { class: "license-name" }, [externalLink(license.url, license.name)]),
    h(
      "ul",
      { class: "license-classes" },
      classes.map((name) =>
        h("li", { class: `license-class license-class-${name}` }, [
          h("strong", { text: LICENSE_CLASS_TEXT[name].label }),
          ` ${LICENSE_CLASS_TEXT[name].detail}`,
        ]),
      ),
    ),
    h("p", { class: "copyright", text: license.copyright }),
    reserved.length > 0
      ? h("div", { class: "callout callout-warning", attrs: { role: "note" } }, [
          h("p", {}, [
            h("strong", { text: "Reserved Font Names: " }),
            reserved.map((name) => `“${name}”`).join(", "),
            ".",
          ]),
          h("p", {
            text: "Subsets and format conversions you make are Modified Versions, which must not use these names. Serve the authors' own web fonts, or rename your files. This playground serves SIL's WOFF2 unchanged.",
          }),
        ])
      : null,
    font.kind === "system"
      ? h("p", {
          class: "callout",
          text: "Licensed with the operating system. Don't host or ship the file: name the font in a font stack, and visitors who have it will see it.",
        })
      : h("div", {}, [
          h("p", { class: "attribution-label", text: "Attribution notice" }),
          h("p", { class: "attribution", text: createAttribution(font) }),
        ]),
  ]);
}

async function copyText(text: string, status: HTMLElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = "Copied.";
  } catch {
    status.textContent = "Couldn't copy: select the text and copy it yourself.";
  }
}

export function codeBlock(title: string, code: string, notes: readonly Child[] = []): HTMLElement {
  const id = uniqueId("code");
  const status = h("span", { class: "copy-status", attrs: { role: "status" } });
  return h("div", { class: "code-block" }, [
    h("div", { class: "code-header" }, [
      h("h4", { text: title, attrs: { id } }),
      h("button", {
        class: "button-quiet",
        text: "Copy",
        attrs: { type: "button", "aria-describedby": id },
        on: { click: () => void copyText(code, status) },
      }),
      status,
    ]),
    h("pre", { attrs: { tabindex: 0, "aria-labelledby": id } }, [h("code", { text: code })]),
    ...notes.map((note) => h("p", { class: "note" }, [note])),
  ]);
}

function fileStem(font: WebFontFamily, style: string): string {
  return `${font.id}${style === "italic" ? "-italic" : ""}`;
}

export function usagePanel(font: FontFamily): HTMLElement {
  const blocks: HTMLElement[] = [
    codeBlock("Font stack", `font-family: ${recommendedStack(font)};`, [
      "Installed Ethiopic fonts follow, so text stays Ethiopic while the font loads or if it fails.",
    ]),
  ];
  if (font.kind === "web" && canSelfHost(font)) {
    const authorFiles = font.source?.release?.webFonts ?? [];
    const css = createFontFaces(font, {
      files: font.styles.map((style) => ({ url: `/fonts/${fileStem(font, style)}.woff2`, style })),
    });
    blocks.push(
      codeBlock("Self-hosted @font-face", css, [
        "unicode-range limits the face to Ethiopic: Latin text keeps your site's Latin font, and the file downloads only for pages with Ethiopic text.",
        font.license.reservedFontNames.length > 0 && authorFiles.length > 0
          ? `Use the authors' web font, unchanged: ${authorFiles[0]} in ${font.source?.release?.url}.`
          : null,
      ]),
    );
    const fontsource = getFontsourceImports(font);
    const measured = font.distribution?.fontsource?.measured;
    if (fontsource) {
      blocks.push(
        codeBlock(
          "With a bundler (Fontsource)",
          `npm install ${fontsource.package}@${font.distribution?.fontsource?.version}\n\n` +
            `// In your entry file:\nimport "${fontsource.package}";\n\n` +
            `/* CSS */\nfont-family: ${createFontStack([fontsource.family, ...ETHIOPIC_SYSTEM_FALLBACKS, genericFamily(font)])};`,
          [
            measured && measured.droppedOther > 0
              ? `Fontsource serves subsets: every Ethiopic character, but ${measured.droppedOther} other characters of the original are missing.`
              : null,
            font.license.reservedFontNames.length > 0
              ? "Subsets are Modified Versions under the OFL, and this font's name is reserved: prefer the authors' web font."
              : null,
          ],
        ),
      );
    }
    if (font.distribution?.googleFonts) {
      blocks.push(
        codeBlock(
          "From Google Fonts",
          `<link rel="stylesheet" href="${createGoogleFontsUrl([font])}" />`,
          [
            "A third-party request: each visitor's browser contacts Google's servers, which see their IP address. Self-hosting avoids this.",
          ],
        ),
      );
    }
  }
  return h("div", { class: "usage" }, blocks);
}
