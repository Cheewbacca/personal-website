import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { sep } from "node:path";

const origin = "https://itymoshenko.com";
const files = new Set(readdirSync("site", { recursive: true })
  .filter(path => statSync("site/" + path).isFile())
  .map(path => path.split(sep).join("/")));

// Everything in site/ goes live. Extend the list when adding a new asset type.
for (const file of files) {
  assert(/(^|\/)LICENSE$|^robots\.txt$|\.(html|css|js|webp|jpg|svg|xml|woff2)$/.test(file)
    && !/(^|\/)\.|^_worker\.js/.test(file), "Unexpected file in site/: " + file);
}
assert(!existsSync("functions"), "Cloudflare Pages would run functions/ as server code");

function checkLink(source, link) {
  const url = new URL(link, origin + "/" + source);
  if (url.origin !== origin) return;
  const path = decodeURIComponent(url.pathname.slice(1));
  const file = url.pathname.endsWith("/") ? path + "index.html" : path;
  assert(files.has(file), source + " references missing file " + file);
}

for (const file of ["index.html", "ua/index.html", "404.html", "robots.txt", "sitemap.xml"]) {
  assert(files.has(file) && statSync("site/" + file).size, "Missing or empty " + file);
}

for (const file of files) {
  if (!/\.(html|css|js)$/.test(file)) continue;
  const text = readFileSync("site/" + file, "utf8");
  if (file.endsWith(".js")) {
    execFileSync(process.execPath, ["--input-type=module", "--check"], { input: text });
    for (const [, link] of text.matchAll(/\bimport\(\s*["']([^"']+)["']/g)) {
      checkLink(file, link);
    }
    continue;
  }
  for (const [, link] of text.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
    checkLink(file, link);
  }
  for (const [, list] of text.matchAll(/\bsrcset=["']([^"']+)["']/gi)) {
    for (const candidate of list.split(",")) checkLink(file, candidate.trim().split(/\s+/)[0]);
  }
  for (const [, link] of text.matchAll(/\burl\(\s*["']?([^'")\s]+)/gi)) {
    checkLink(file, link);
  }
}
console.log("Site checks passed for " + files.size + " files.");
