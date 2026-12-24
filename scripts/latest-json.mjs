// Writes latest.json, the file the app reads to find out about a new version.
// node scripts/latest-json.mjs <bundle folder> <download address> <output file>
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [folder, address, output] = process.argv.slice(2);
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const setup = readdirSync(folder).filter((f) => f.endsWith(`_${version}_x64-setup.exe`));
if (setup.length !== 1) throw new Error(`Expected one installer for ${version}, found ${setup.length}`);

const signature = readFileSync(join(folder, `${setup[0]}.sig`), "utf8").trim();
writeFileSync(
  output,
  JSON.stringify({ version, pub_date: new Date().toISOString(), platforms: { "windows-x86_64": { signature, url: `${address}/${encodeURIComponent(setup[0])}` } } }, null, 2),
);
