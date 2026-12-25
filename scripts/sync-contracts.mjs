import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const sourceDir = path.join(repoRoot, "shared", "contracts");
const targets = [
  path.join(repoRoot, "backend", "src", "types", "contracts"),
  path.join(repoRoot, "frontend", "src", "types", "contracts"),
];

const checkOnly = process.argv.includes("--check");
const sourceFiles = fs
  .readdirSync(sourceDir)
  .filter((name) => name.endsWith(".ts"))
  .sort();

let driftFound = false;

for (const targetDir of targets) {
  if (!checkOnly) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  for (const fileName of sourceFiles) {
    const srcPath = path.join(sourceDir, fileName);
    const dstPath = path.join(targetDir, fileName);
    const srcContent = fs.readFileSync(srcPath, "utf8");

    if (checkOnly) {
      if (!fs.existsSync(dstPath) || fs.readFileSync(dstPath, "utf8") !== srcContent) {
        console.error(`Contract drift detected: ${path.relative(repoRoot, dstPath)}`);
        driftFound = true;
      }
    } else {
      fs.writeFileSync(dstPath, srcContent, "utf8");
    }
  }
}

if (checkOnly && driftFound) {
  process.exit(1);
}

console.log(
  checkOnly
    ? `Contracts verified (${sourceFiles.length} files across ${targets.length} targets)`
    : `Contracts synced (${sourceFiles.length} files -> ${targets.length} targets)`
);
