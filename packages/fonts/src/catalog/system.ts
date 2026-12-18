import { SYSTEM_FONT_TERMS } from "../licensing.js";
import type { FontLicense, SystemFontFamily } from "../types.js";

const MICROSOFT_LICENSE: FontLicense = {
  id: "LicenseRef-Microsoft-Windows-Font",
  name: "Microsoft font licence (bundled with Windows)",
  url: "https://learn.microsoft.com/typography/fonts/font-faq",
  copyright: "© 2018 Microsoft Corporation. All Rights Reserved.",
  reservedFontNames: [],
  terms: SYSTEM_FONT_TERMS,
};

const APPLE_LICENSE: FontLicense = {
  id: "LicenseRef-Apple-macOS-Font",
  name: "Apple software licence (bundled with macOS)",
  url: "https://www.apple.com/legal/sla/",
  copyright: "Apple Inc.",
  reservedFontNames: [],
  terms: SYSTEM_FONT_TERMS,
};

const CHECKED_AT = "2026-12-17";
const WINDOWS_10_FONTS = "https://learn.microsoft.com/typography/fonts/windows_10_font_list";
const WINDOWS_11_FONTS = "https://learn.microsoft.com/typography/fonts/windows_11_font_list";

/**
 * Operating-system fonts with Ethiopic coverage, for fallback stacks. Facts come from the
 * vendors' own font lists (see each entry's references). Order: most reliably installed first.
 */
export const SYSTEM_FAMILIES: readonly SystemFontFamily[] = [
  {
    kind: "system",
    id: "kefa",
    family: "Kefa",
    vendor: "Apple",
    description: "Apple's Ethiopic font on macOS.",
    installs: [
      {
        platform: "macOS 15 Sequoia",
        family: "Kefa",
        weights: [400, 700],
        availability: "listed",
      },
      {
        platform: "macOS 26 Tahoe",
        family: "Kefa III",
        weights: [300, 400, 700, 800],
        availability: "listed",
        note: "Apple lists Light, Regular, Bold and ExtraBold styles under the name Kefa III.",
      },
    ],
    license: APPLE_LICENSE,
    verification: {
      checkedAt: CHECKED_AT,
      references: [
        "https://support.apple.com/en-us/120414",
        "https://support.apple.com/en-us/122869",
      ],
    },
  },
  {
    kind: "system",
    id: "ebrima",
    family: "Ebrima",
    vendor: "Microsoft",
    description:
      "Windows' default font for African scripts (Adlam, Bamum, Ethiopic, N'Ko, Osmanya, Tifinagh, Vai). Its Latin is based on Segoe UI.",
    installs: [
      { platform: "Windows 10", family: "Ebrima", weights: [400, 700], availability: "default" },
      { platform: "Windows 11", family: "Ebrima", weights: [400, 700], availability: "default" },
    ],
    license: MICROSOFT_LICENSE,
    verification: {
      checkedAt: CHECKED_AT,
      references: [
        "https://learn.microsoft.com/typography/font-list/ebrima",
        WINDOWS_10_FONTS,
        WINDOWS_11_FONTS,
      ],
    },
  },
  {
    kind: "system",
    id: "nyala",
    family: "Nyala",
    vendor: "Microsoft",
    description:
      "Ethiopic text face designed for Microsoft by John Hudson (Tiro Typeworks) and Geraldine Wade.",
    installs: [
      {
        platform: "Windows 10",
        family: "Nyala",
        weights: [400],
        availability: "optional",
        note: "Part of the Ethiopic Supplemental Fonts feature, installed with an Ethiopic-script language.",
      },
      {
        platform: "Windows 11",
        family: "Nyala",
        weights: [400],
        availability: "optional",
        note: "Part of the Ethiopic Supplemental Fonts feature, installed with an Ethiopic-script language.",
      },
    ],
    license: MICROSOFT_LICENSE,
    verification: {
      checkedAt: CHECKED_AT,
      references: [
        "https://learn.microsoft.com/typography/font-list/nyala",
        WINDOWS_10_FONTS,
        WINDOWS_11_FONTS,
      ],
    },
  },
];

/**
 * System family names to put after a web font in an Ethiopic font stack, most reliably
 * installed first: macOS (Kefa III, Kefa), then Windows (Ebrima by default, Nyala with the
 * Ethiopic feature). Add a generic family last.
 *
 * @example createFontStack(["Noto Sans Ethiopic", ...ETHIOPIC_SYSTEM_FALLBACKS, "sans-serif"])
 */
export const ETHIOPIC_SYSTEM_FALLBACKS: readonly string[] = Object.freeze([
  ...new Set(
    SYSTEM_FAMILIES.flatMap((font) =>
      [...font.installs].reverse().map((install) => install.family),
    ),
  ),
]);
