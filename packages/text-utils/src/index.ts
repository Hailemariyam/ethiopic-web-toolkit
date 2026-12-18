// Character information and classification (Unicode Character Database).
export type {
  EthiopicCharacterInfo,
  EthiopicCharacterKind,
  EthiopicGeneralCategory,
} from "./unicode/characters.js";
export {
  getEthiopicCharacterInfo,
  getEthiopicCharacterKind,
  getEthiopicNumeralValue,
  isEthiopicCombiningMark,
  isEthiopicNumeral,
  isEthiopicPunctuation,
  isEthiopicSyllable,
  isEthiopicTonalMark,
} from "./unicode/characters.js";
export type { SyllableOrder } from "./unicode/syllables.js";
export { getSyllableOrder, getSyllableSeries, toSyllableOrder } from "./unicode/syllables.js";
export type { GeneralCategory } from "./unicode/categories.js";
export { getGeneralCategory } from "./unicode/categories.js";
export { UCD_VERSION } from "./unicode/data.generated.js";

// Detection and scripts.
export {
  containsEthiopic,
  countEthiopicCharacters,
  getEthiopicCharacters,
  isEthiopic,
  isEthiopicCharacter,
} from "./detection/detection.js";
export type {
  LetterScript,
  ScriptAnalysis,
  ScriptName,
  ScriptRun,
  ScriptRunOptions,
} from "./detection/scripts.js";
export { analyzeScripts, getScriptRuns } from "./detection/scripts.js";

// Normalization and validation.
export type { NormalizeEthiopicOptions } from "./normalization/normalize.js";
export { normalizeEthiopic, repairFullStops } from "./normalization/normalize.js";
export type { TextIssue, TextIssueCode, TextIssueSeverity } from "./validation/validate.js";
export { validateEthiopicText } from "./validation/validate.js";

// Numerals.
export type { EthiopicNumberMatch, ParseEthiopicNumberOptions } from "./numerals/numerals.js";
export {
  findEthiopicNumbers,
  formatEthiopicNumber,
  fromEthiopicNumerals,
  isEthiopicNumber,
  parseEthiopicBigInt,
  parseEthiopicNumber,
  toEthiopicNumerals,
} from "./numerals/numerals.js";

// Segmentation and grapheme-safe strings.
export type { WordSegment, WordSegmentKind } from "./segmentation/words.js";
export { countWords, segmentWords, splitWords } from "./segmentation/words.js";
export type { SentenceOptions, SentenceSegment } from "./segmentation/sentences.js";
export { segmentSentences, splitSentences } from "./segmentation/sentences.js";
export type { TruncateOptions } from "./segmentation/graphemes.js";
export {
  countGraphemes,
  sliceGraphemes,
  splitGraphemes,
  truncateText,
} from "./segmentation/graphemes.js";
