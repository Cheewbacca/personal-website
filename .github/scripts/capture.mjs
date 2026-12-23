import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, statSync } from "node:fs";

const [url, size = "1440x900", scenario] = process.argv.slice(2);
if (!url || !/^https?:$/.test(new URL(url).protocol) || !/^\d+x\d+$/.test(size)) {
  throw new Error("Usage: npm run capture -- URL [WIDTHxHEIGHT] [scenario.js]");
}

mkdirSync(".scratch/captures", { recursive: true });
const dir = mkdtempSync(`.scratch/captures/${size}-`);
const session = `capture-${process.pid}`;
const movie = `${dir}/demo.mp4`;
const shot = `${dir}/result.png`;

function cli(...args) {
  const output = execFileSync(process.execPath, [
    "node_modules/@playwright/cli/playwright-cli.js", `-s=${session}`, ...args,
  ], { encoding: "utf8", timeout: 90000 });
  if (/^### Error/m.test(output)) throw new Error(output);
}

try {
  cli("open", "--browser=chrome");
  cli("resize", ...size.split("x"));
  cli("video-start", movie, `--size=${size}`, "--cursor");
  cli("goto", url);
  if (scenario) cli("run-code", `--filename=${scenario}`);
  cli("run-code", "async page => { await page.evaluate(() => document.fonts.ready.then(() => true)); await page.waitForTimeout(800); }");
  cli("screenshot", `--filename=${shot}`);
  cli("video-stop");
  for (const file of [shot, movie]) {
    if (!statSync(file).size) throw new Error(`Empty capture: ${file}`);
    console.log(file);
  }
} finally {
  cli("close");
}
