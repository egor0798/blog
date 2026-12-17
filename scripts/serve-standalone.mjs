// Запускает standalone-сборку так же, как в Docker: копирует public/ и
// .next/static рядом с server.js и стартует его. Кроссплатформенно (без cp).
import { cpSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const standalone = join(root, ".next", "standalone");

if (!existsSync(join(standalone, "server.js"))) {
  console.error("No standalone build found. Run `npm run build` first.");
  process.exit(1);
}

cpSync(join(root, "public"), join(standalone, "public"), { recursive: true });
cpSync(join(root, ".next", "static"), join(standalone, ".next", "static"), { recursive: true });

process.chdir(standalone);
await import(pathToFileURL(join(standalone, "server.js")).href);
