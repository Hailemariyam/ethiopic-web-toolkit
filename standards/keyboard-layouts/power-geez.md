# Power Geez: research notes

**Status: not implemented.** No layout ships under this name. This page records what is known so far, so that the work can continue when a reference is available.

## The product

Power Geez is a commercial Ethiopic input program by Concepts Data Systems PLC, Addis Ababa. The SRS asks for a compatible layout because many typists know its key sequences.

## What we found (2026-12-17)

| Source                                                                      | Finding                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The vendor                                                                  | No public specification of the key sequences, and no current documentation online that we could find                                                                                                                                        |
| User manuals (2009, 2010 editions)                                          | Found only on third-party document-sharing sites, with text extraction too garbled to read the key tables reliably. Not an authentic, citable reference                                                                                     |
| Third-party descriptions (blog posts, cheat sheets, open-source imitations) | They disagree with each other. For example, one repository describing a "Power Geez 2026" layout assigns `e` to the sixth order and `y` to the fifth, which other descriptions don't. None says which product version or how it was checked |

The SRS (§7.1) forbids assuming that two layouts share mappings. Building on these descriptions would do exactly that, so nothing was built.

## What is needed

Either of these, then the [verification protocol](README.md#what-verified-means):

1. **The product**: a licensed copy of a named version, on which contributors record what each key sequence types (behaviour only, in our own words; see the protocol's intellectual property rules). Check the licence first: if it forbids describing or reverse-engineering the program's behaviour, stop and open a discussion.
2. **Documentation from the vendor**: a manual or key chart published by Concepts Data Systems for a named version.

Questions to answer with that reference are listed under [Things to establish per layout](README.md#things-to-establish-per-layout). Until then, users who know Power Geez can use the Amharic mnemonic layout, whose principles (consonant then vowel) are similar, though its key assignments are not the same.
