# Abyssinica SIL web font

`AbyssinicaSIL-Regular.woff2` is copied unchanged from SIL's release package, so it is an
Original Version under the SIL Open Font License and may be served under its reserved name
"Abyssinica SIL". `OFL.txt` is the licence from the same package.

|                 |                                                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package         | `AbyssinicaSIL-2.300.zip`, from https://github.com/silnrsi/font-abyssinica/releases/tag/v2.300 (identical to https://software.sil.org/downloads/r/abyssinica/AbyssinicaSIL-2.300.zip) |
| Package SHA-256 | `725e6cd58be6495e0e53f367608db36d9f818498bccba739d742892c5a3d8151`                                                                                                                    |
| File            | `AbyssinicaSIL-2.300/web/AbyssinicaSIL-Regular.woff2`                                                                                                                                 |
| File SHA-256    | `761d4a8233027bdb6c78fb0602063b68d8b8499037847d2300d2d298006b4f11`                                                                                                                    |

## Why not the Fontsource files?

Abyssinica SIL reserves the names "Abyssinica" and "SIL". Fontsource's files are subsets, which
the OFL treats as Modified Versions (OFL-FAQ 2.5). A Modified Version may keep a reserved name
only if it is functionally equivalent to the original, including "the same full character
inventory" (OFL-FAQ 2.7–2.8). Together, the Fontsource subsets keep every Ethiopic character but
drop 105 others, so the playground serves SIL's own web font instead. `src/fonts.test.ts`
checks the hash and that this file has the same characters as SIL's TTF.
