// Sandbox entrypoint for predicted-stocks-week-01.
// Runs offline in the grader sandbox; publishes the bind receipt
// so make.fun can read the signed agent window snapshot.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";

const candidates = ["/bot/PREDICTED.json", "PREDICTED.json", "./PREDICTED.json"];
const source = candidates.find((p) => existsSync(p));
if (!source) throw new Error("PREDICTED.json not found next to the entrypoint");
// Byte-identical output across the grader's two runs: plain copy, no rewrite.
mkdirSync("/output", { recursive: true });
copyFileSync(source, "/output/PREDICTED.json");
console.log(`published bind receipt from ${source} to /output/PREDICTED.json`);
