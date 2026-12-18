import { OFL_TERMS } from "../licensing.js";
import type {
  FontCategory,
  FontDistribution,
  FontLicense,
  FontSource,
  FontsourceFile,
  Verification,
} from "../types.js";

/**
 * The hand-checked part of a built-in family. Everything that can be read from the font files
 * (weights, axes, styles, coverage, languages, versions) comes from the measurements instead,
 * and the tests check the curated fields against the files where they overlap.
 */
export interface CuratedFamily {
  readonly id: string;
  readonly family: string;
  readonly category: FontCategory;
  readonly designers: readonly string[];
  readonly description: string;
  readonly license: FontLicense;
  readonly source: FontSource;
  readonly distribution: FontDistribution;
  readonly verification: Verification;
}

const CHECKED_AT = "2026-12-17";
const OFL_URL = "https://openfontlicense.org";
const GOOGLE_FONTS_RAW = "https://raw.githubusercontent.com/google/fonts";

function ofl(copyright: string, reservedFontNames: readonly string[] = []): FontLicense {
  return {
    id: "OFL-1.1",
    name: "SIL Open Font License 1.1",
    url: OFL_URL,
    copyright,
    reservedFontNames,
    terms: OFL_TERMS,
  };
}

/** References for a family served by Google Fonts: its metadata and licence at a pinned commit. */
function googleFontsReferences(directory: string, commit: string, upstream: string): string[] {
  return [
    `${GOOGLE_FONTS_RAW}/${commit}/ofl/${directory}/METADATA.pb`,
    `${GOOGLE_FONTS_RAW}/${commit}/ofl/${directory}/OFL.txt`,
    upstream,
  ];
}

function fontsourceFiles(
  prefix: string,
  axis: string,
  styles: readonly ("normal" | "italic")[] = ["normal"],
): FontsourceFile[] {
  return styles.flatMap((style) =>
    (["ethiopic", "latin", "latin-ext"] as const).map((subset) => ({
      subset,
      style,
      path: `files/${prefix}-${subset}-${axis}-${style}.woff2`,
    })),
  );
}

export const CURATED_FAMILIES: readonly CuratedFamily[] = [
  {
    id: "noto-sans-ethiopic",
    family: "Noto Sans Ethiopic",
    category: "sans-serif",
    designers: ["Google"],
    description: "Sans-serif Ethiopic from Google's Noto project, with weight and width axes.",
    license: ofl("Copyright 2022 The Noto Project Authors (https://github.com/notofonts/ethiopic)"),
    source: {
      repository: "https://github.com/notofonts/ethiopic",
      release: {
        version: "2.102",
        url: "https://github.com/notofonts/ethiopic/releases/download/NotoSansEthiopic-v2.102/NotoSansEthiopic-v2.102.zip",
      },
    },
    distribution: {
      googleFonts: { family: "Noto Sans Ethiopic" },
      fontsource: {
        package: "@fontsource-variable/noto-sans-ethiopic",
        version: "5.3.1",
        family: "Noto Sans Ethiopic Variable",
        files: fontsourceFiles("noto-sans-ethiopic", "standard"),
      },
    },
    verification: {
      checkedAt: CHECKED_AT,
      references: googleFontsReferences(
        "notosansethiopic",
        "8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5",
        "https://github.com/notofonts/ethiopic",
      ),
    },
  },
  {
    id: "noto-serif-ethiopic",
    family: "Noto Serif Ethiopic",
    category: "serif",
    designers: ["Google"],
    description: "Serif companion to Noto Sans Ethiopic, with weight and width axes.",
    license: ofl("Copyright 2022 The Noto Project Authors (https://github.com/notofonts/ethiopic)"),
    source: {
      repository: "https://github.com/notofonts/ethiopic",
      release: {
        version: "2.102",
        url: "https://github.com/notofonts/ethiopic/releases/download/NotoSerifEthiopic-v2.102/NotoSerifEthiopic-v2.102.zip",
      },
    },
    distribution: {
      googleFonts: { family: "Noto Serif Ethiopic" },
      fontsource: {
        package: "@fontsource-variable/noto-serif-ethiopic",
        version: "5.3.1",
        family: "Noto Serif Ethiopic Variable",
        files: fontsourceFiles("noto-serif-ethiopic", "standard"),
      },
    },
    verification: {
      checkedAt: CHECKED_AT,
      references: googleFontsReferences(
        "notoserifethiopic",
        "8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5",
        "https://github.com/notofonts/ethiopic",
      ),
    },
  },
  {
    id: "menbere",
    family: "Menbere",
    category: "sans-serif",
    designers: ["Aleme Tadesse", "Sorkin Type", "Eben Sorkin"],
    description: "Sans-serif Ethiopic and Latin with a weight axis.",
    license: ofl(
      "Copyright 2022 The Menbere Project Authors (https://github.com/SorkinType/Menbere/)",
    ),
    source: { repository: "https://github.com/googlefonts/Menbere" },
    distribution: {
      googleFonts: { family: "Menbere" },
      fontsource: {
        package: "@fontsource-variable/menbere",
        version: "5.3.1",
        family: "Menbere Variable",
        files: fontsourceFiles("menbere", "wght"),
      },
    },
    verification: {
      checkedAt: CHECKED_AT,
      references: googleFontsReferences(
        "menbere",
        "590db0c4cb951a8be8772a46bef103de7334e4f7",
        "https://github.com/googlefonts/Menbere",
      ),
    },
  },
  {
    id: "abyssinica-sil",
    family: "Abyssinica SIL",
    category: "serif",
    designers: ["SIL International"],
    description: "Serif Ethiopic text face from SIL, in one regular weight.",
    license: ofl(
      "Copyright (c) 2000-2024, SIL Global (https://www.sil.org/); Modern Gurage glyphs Copyright (c) 2021-2022 The Ge'ez Frontier Foundation",
      ["Abyssinica", "SIL"],
    ),
    source: {
      repository: "https://github.com/silnrsi/font-abyssinica",
      release: {
        version: "2.300",
        url: "https://github.com/silnrsi/font-abyssinica/releases/download/v2.300/AbyssinicaSIL-2.300.zip",
        sha256: "725e6cd58be6495e0e53f367608db36d9f818498bccba739d742892c5a3d8151",
        webFonts: [
          "AbyssinicaSIL-2.300/web/AbyssinicaSIL-Regular.woff2",
          "AbyssinicaSIL-2.300/web/AbyssinicaSIL-Regular.woff",
        ],
      },
    },
    distribution: {
      googleFonts: { family: "Abyssinica SIL" },
      fontsource: {
        package: "@fontsource/abyssinica-sil",
        version: "5.3.1",
        family: "Abyssinica SIL",
        files: fontsourceFiles("abyssinica-sil", "400"),
      },
    },
    verification: {
      checkedAt: CHECKED_AT,
      references: googleFontsReferences(
        "abyssinicasil",
        "6484ce4fba7e3b8d7815ebc13d70edda6c5eb77b",
        "https://github.com/silnrsi/font-abyssinica",
      ),
    },
  },
  {
    id: "hibur-mono",
    family: "Hibur Mono",
    category: "monospace",
    designers: ["TypeHabesha", "Behailu Berento"],
    description: "Monospaced Ethiopic and Latin, for code, data and tabular text.",
    license: ofl(
      "Copyright 2025-2026 The Hibur Mono Font Project Authors (https://github.com/typehabesha/HiburMono)",
    ),
    source: {
      repository: "https://github.com/typehabesha/HiburMono",
      release: {
        version: "1.0.1",
        url: "https://github.com/typehabesha/HiburMono/releases/download/v1.0.1/HiburMono-v1.0.1.zip",
        sha256: "858f12ab35043856fd39d742f4e2ad64b5d630deaecbcbc27fcfa690373c5f30",
        webFonts: ["HiburMono-v1.0.1/fonts/webfonts/HiburMono-Regular.woff2"],
      },
    },
    distribution: {
      googleFonts: { family: "Hibur Mono" },
      fontsource: {
        package: "@fontsource/hibur-mono",
        version: "5.3.2",
        family: "Hibur Mono",
        files: fontsourceFiles("hibur-mono", "400"),
      },
    },
    verification: {
      checkedAt: CHECKED_AT,
      references: googleFontsReferences(
        "hiburmono",
        "680508bc670479994fe6809c53473603dbddd63d",
        "https://github.com/typehabesha/HiburMono",
      ),
    },
  },
  {
    id: "agbalumo",
    family: "Agbalumo",
    category: "display",
    designers: ["Raphael Alẹ́gbẹ́lẹ́yẹ̀", "Sorkin Type", "Eben Sorkin"],
    description: "Display face for headings, covering Ethiopic, Latin and Cyrillic in one weight.",
    license: ofl(
      "Copyright 2023 The Agbalumo Project Authors (https://github.com/SorkinType/Agbalumo)",
    ),
    source: { repository: "https://github.com/googlefonts/Agbalumo" },
    distribution: {
      googleFonts: { family: "Agbalumo" },
      fontsource: {
        package: "@fontsource/agbalumo",
        version: "5.3.1",
        family: "Agbalumo",
        files: fontsourceFiles("agbalumo", "400"),
      },
    },
    verification: {
      checkedAt: CHECKED_AT,
      references: googleFontsReferences(
        "agbalumo",
        "81b5f6d5d03ff881640024f73acca7ecd15b989e",
        "https://github.com/googlefonts/Agbalumo",
      ),
    },
  },
  {
    id: "google-sans",
    family: "Google Sans",
    category: "sans-serif",
    designers: ["Google"],
    description: "Google's multi-script sans-serif, with italics.",
    license: ofl(
      "Copyright 2025 The Google Sans Project Authors (https://github.com/googlefonts/googlesans)",
    ),
    source: {
      repository: "https://github.com/googlefonts/googlesans",
      release: {
        version: "14.000",
        url: "https://github.com/googlefonts/googlesans/releases/download/v14.000/GoogleSans-v14.000.zip",
      },
    },
    distribution: {
      googleFonts: { family: "Google Sans" },
      fontsource: {
        package: "@fontsource-variable/google-sans",
        version: "5.3.5",
        family: "Google Sans Variable",
        files: fontsourceFiles("google-sans", "wght", ["normal", "italic"]),
      },
    },
    verification: {
      checkedAt: CHECKED_AT,
      references: googleFontsReferences(
        "googlesans",
        "d4eb04601981780781306966afb88e876652bab4",
        "https://github.com/googlefonts/googlesans",
      ),
    },
  },
];
