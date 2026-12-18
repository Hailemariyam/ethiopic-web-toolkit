// Downloads the reference implementation of the Amharic mnemonic layout into .cache/keyman, for
// `pnpm verify:keyman`: the KeymanWeb engine and the Geʾez Frontier Foundation's compiled Amharic
// keyboard, both MIT-licensed. Each file must match its pinned SHA-256, so the comparison always
// runs against the versions the layout's specification names. Nothing is downloaded otherwise.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const CACHE = new URL("../.cache/keyman/", import.meta.url);

export const KEYMAN_FILES = [
  {
    name: "keymanweb.js",
    url: "https://s.keyman.com/kmw/engine/18.0.255/keymanweb.js",
    sha256: "ea7c460fc90c6dd75401738c3665664723daaad46fc6567dfcf6974a2ed73ea8",
  },
  {
    name: "gff_amharic-3.3.js",
    url: "https://s.keyman.com/keyboard/gff_amharic/3.3/gff_amharic-3.3.js",
    sha256: "c3d8425b879bac6d580a84e2defef3e4019b692790a646ad39f2dee89dc10b72",
  },
];

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

mkdirSync(CACHE, { recursive: true });
for (const file of KEYMAN_FILES) {
  const path = new URL(file.name, CACHE);
  if (existsSync(path) && sha256(readFileSync(path)) === file.sha256) {
    console.log(`${file.name}: cached`);
    continue;
  }
  const response = await fetch(file.url);
  if (!response.ok) throw new Error(`${file.url}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = sha256(bytes);
  if (actual !== file.sha256) {
    throw new Error(`${file.url}: SHA-256 ${actual}, expected ${file.sha256}. Not saved.`);
  }
  writeFileSync(path, bytes);
  console.log(`${file.name}: downloaded (${bytes.length} bytes)`);
}
