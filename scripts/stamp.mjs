// Adds ?v=<hash of the file> to every link to assets/… in the HTML pages, so browsers fetch a file
// again as soon as it changes instead of showing an old cached copy. Run by `npm run build`.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const skip = new Set(["node_modules", ".git", "scripts"]);

function pages(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (skip.has(name)) return [];
    if (statSync(path).isDirectory()) return pages(path);
    return name.endsWith(".html") ? [path] : [];
  });
}

const hashes = new Map();
function hashOf(file) {
  if (!hashes.has(file)) hashes.set(file, createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8));
  return hashes.get(file);
}

let changed = 0;
for (const page of pages(root)) {
  const before = readFileSync(page, "utf8");
  // href="…assets/x.css" or src="../../assets/icons/y.png", with or without an old ?v=
  const after = before.replace(/((?:href|src)=")((?:\.\.\/)*assets\/[^"?#]+)(\?v=[0-9a-f]+)?(")/g, (all, open, url, _old, close) => {
    const file = resolve(dirname(page), url);
    if (!existsSync(file)) return all;
    return `${open}${url}?v=${hashOf(file)}${close}`;
  });
  if (after !== before) { writeFileSync(page, after); changed++; }
}
console.log(`Stamped asset links in ${changed} page(s).`);
