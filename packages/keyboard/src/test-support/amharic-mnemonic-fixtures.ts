// Reference fixtures for the Amharic mnemonic layout: typed keys → expected text.
//
// Source: the GFF Amharic keyboard help, version 3.3
// (https://help.keyman.com/keyboard/gff_amharic/current-version, retrieved 2026-12-17),
// the reference implementation's own documentation. Keyboard © Geʾez Frontier Foundation, MIT.
// The help page's examples and typing tables are transcribed here unchanged, as data. They are
// independent of how the layout's rules are written, so they check them.
//
// Rules the help page doesn't document come from the keyboard's source (gff_amharic.kmn,
// commit bdddb28f11b47f20d549e1e616148a162f8d686b, 2025-07-25) and are listed separately.

/** Worked examples from the help page's "Quick Start" section and its key example. */
export const HELP_EXAMPLES: readonly (readonly [keys: string, text: string])[] = [
  ["selam", "ሰላም"],
  ["TienaysTlN", "ጤናይስጥልኝ"],
  ["Tiena ysTlN", "ጤና ይስጥልኝ"],
  ["sselam", "ሠላም"],
  ["SSeHey", "ፀሐይ"],
  ["mua", "ሟ"],
  ["guie", "ጔ"],
  ["gebr'iel", "ገብርኤል"],
  ["mel'ak", "መልአክ"],
  ["m'eeraf", "ምዕራፍ"],
  ["mel''ak", "መል'አክ"],
  ["#1", "፩"],
  [";", "፤"],
  [";;", ";"],
];

/** Vowel suffixes of the typing table's columns, after the consonant key. */
export const TABLE_SUFFIXES = ["e", "u", "i", "a", "ie", "", "o", "ue", "uu", "ui", "ua", "uie"];

/**
 * The help page's typing table: the consonant key or keys, then one letter per column of
 * {@link TABLE_SUFFIXES} (orders one to seven, then labialized forms), with · where the table is
 * blank. Vowel keys are documented as case-insensitive.
 */
export const HELP_TABLE: readonly (readonly string[])[] = [
  ["h", "ሀሁሂሃሄህሆ·····"],
  ["l", "L", "ለሉሊላሌልሎ···ሏ·"],
  ["H", "ሐሑሒሓሔሕሖ···ሗ·"],
  ["m", "M", "መሙሚማሜምሞ···ሟ·"],
  ["ss", "ሠሡሢሣሤሥሦ···ሧ·"],
  ["r", "R", "ረሩሪራሬርሮ···ሯ·"],
  ["s", "ሰሱሲሳሴስሶ···ሷ·"],
  ["x", "X", "ሸሹሺሻሼሽሾ···ሿ·"],
  ["q", "Q", "ቀቁቂቃቄቅቆቈቍቊቋቌ"],
  ["b", "B", "በቡቢባቤብቦ···ቧ·"],
  ["v", "V", "ቨቩቪቫቬቭቮ···ቯ·"],
  ["t", "ተቱቲታቴትቶ···ቷ·"],
  ["c", "ቸቹቺቻቼችቾ···ቿ·"],
  ["hh", "ኀኁኂኃኄኅኆኈኍኊኋኌ"],
  ["n", "ነኑኒናኔንኖ···ኗ·"],
  ["N", "ኘኙኚኛኜኝኞ···ኟ·"],
  ["k", "ከኩኪካኬክኮኰኵኲኳኴ"],
  ["K", "ኸኹኺኻኼኽኾዀዅዂዃዄ"],
  ["w", "W", "ወዉዊዋዌውዎ·····"],
  ["z", "ዘዙዚዛዜዝዞ···ዟ·"],
  ["Z", "ዠዡዢዣዤዥዦ···ዧ·"],
  ["y", "Y", "የዩዪያዬይዮ·····"],
  ["d", "ደዱዲዳዴድዶ···ዷ·"],
  ["j", "J", "ጀጁጂጃጄጅጆ···ጇ·"],
  ["g", "G", "ገጉጊጋጌግጎጐጕጒጓጔ"],
  ["T", "ጠጡጢጣጤጥጦ···ጧ·"],
  ["C", "ጨጩጪጫጬጭጮ···ጯ·"],
  ["P", "ጰጱጲጳጴጵጶ···ጷ·"],
  ["S", "ጸጹጺጻጼጽጾ···ጿ·"],
  ["SS", "ፀፁፂፃፄፅፆ·····"],
  ["f", "F", "ፈፉፊፋፌፍፎ···ፏ·"],
  ["p", "ፐፑፒፓፔፕፖ···ፗ·"],
];

/** The table's lone-vowel rows (አልፍ and ዐይን). */
export const HELP_VOWELS: readonly (readonly [keys: string, text: string])[] = [
  ["a", "አ"],
  ["u", "ኡ"],
  ["i", "ኢ"],
  ["aaaa", "ኣ"],
  ["ie", "ኤ"],
  ["e", "እ"],
  ["o", "ኦ"],
  ["aaa", "ዐ"],
  ["uu", "ዑ"],
  ["ii", "ዒ"],
  ["aa", "ዓ"],
  ["iie", "ዔ"],
  ["ee", "ዕ"],
  ["oo", "ዖ"],
];

/** The "Ethiopic Punctuation" table. */
export const HELP_PUNCTUATION: readonly (readonly [keys: string, text: string])[] = [
  [":", "፡"],
  ["::", "።"],
  [",", "፣"],
  [",,", "፥"],
  [";", "፤"],
  [":-", "፦"],
  [":+", "፠"],
  [":#", "፨"],
  ["<", "‹"],
  [">", "›"],
  ["<<", "«"],
  [">>", "»"],
];

/** The "Ethiopic Numerals" table, and its note that zeros continue up to ፼፼. */
export const HELP_NUMERALS: readonly (readonly [keys: string, text: string])[] = [
  ...[..."፩፪፫፬፭፮፯፰፱"].map((numeral, index) => [`#${index + 1}`, numeral] as const),
  ...[..."፲፳፴፵፶፷፸፹፺"].map((numeral, index) => [`#${index + 1}0`, numeral] as const),
  ["#100", "፻"],
  ["#1000", "፲፻"],
  ["#10000", "፼"],
  ["#100000000", "፼፼"],
];

/**
 * Behaviour the help page doesn't document, read from the keyboard's rules. `pnpm verify:keyman`
 * confirms them, with every other fixture, on the reference implementation (KeymanWeb).
 */
export const SOURCE_RULES: readonly (readonly [keys: string, text: string, rule: string])[] = [
  ["ae", "ኧ", "'አ' + e > 'ኧ'"],
  ["ea", "ኣ", "'እ' + a > 'ኣ'"],
  ["aaaaa", "ኣአ", "no rule for 'ኣ' + a: a new አ"],
  ["saa", "ሳአ", "no rule for a fourth order + a"],
  ["sie", "ሴ", "any(ሣልስ) + e > index(ኃምስ)"],
  ["hue", "ኈ", "ካዕብ፡ልዩ: ሁ takes ኀ's labiovelars"],
  ["hua", "ኋ", "ሁ + a > ኋ"],
  ["SSua", "ጿ", "ፁ + a > ጿ"],
  ["muu", "ሙኡ", "no labiovelars for መ"],
  ["koo", "ኰ", "'ኮ' + 'o' > 'ኰ'"],
  ["kooo", "ኮ", "'ኰ' + 'o' > 'ኮ'"],
  ["koO", "ኮኦ", "the swap is lowercase o only"],
  ["X", "ሽ", "uppercase letters of ሌሎች፡keys"],
  ["D", "ድ", "uppercase letters of ሌሎች፡keys"],
  ["E", "እ", "lone vowels are case-insensitive"],
  [":::", ":", "'።' + ':' > ':'"],
  ["::::", "፡", "':' + ':' > '፡'"],
  [",,,", ",", "'፥' + ',' > ','"],
  [",,,,", "፣", "',' + ',' > '፣'"],
  ["<<<", "<", "'«' + '<' > '<'"],
  [">>>", ">", "'»' + '>' > '>'"],
  ["_", "፟", "'_' > U+135F"],
  ["__", "_", "U+135F + '_' > '_'"],
  ["'", "'", "no rule: the apostrophe itself"],
  [":'", "፡", "'፡' + \"'\" > '፡'"],
  ["sa'", "ሳ'", "no stop after a fourth order"],
  ["a'a", "አአ", "a stop after a lone vowel"],
  ["s'a", "ስአ", "a stop after a sixth order"],
  ["s's", "ስስ", "a stop blocks the double strike"],
  ["10:30", "10:30", "digit + ፡ + digit becomes :"],
  ["1,500", "1,500", "digit + ፣ + digit becomes ,"],
  ["1,000", "1፣000", "the correction needs a digit from 1 to 9 after the mark"],
  ["10:05", "10፡05", "the correction needs a digit from 1 to 9 after the mark"],
  ["#12", "፩2", "digits after a numeral stay Arabic on the web keyboard"],
  ["#200", "፪፻", "any(tens) + 0 > index(ones) ፻"],
  ["#2000", "፳፻", "any(ones) ፻ + 0 > index(tens) ፻"],
  ["#1000000000", "፼፼", "'፼፼' + '0' > context (ignored)"],
  ["#", "#", "no rule for # alone"],
  ["##1", "#፩", "'#' + '1' > '፩' matches the second #"],
  ["1", "1", "digits are left alone"],
  ["hello world", "ሀልሎ ዎርልድ", "every letter key types Ethiopic"],
  ["ሰላም", "ሰላም", "Ethiopic text passes through"],
  ["ስa", "ሳ", "composition with text that was already there"],
];
