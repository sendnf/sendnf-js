/**
 * Build do pacote do npm: um arquivo só (dist/cli.js), ESM, para Node 20+, com o shebang do npx.
 * Sem dependências em tempo de execução.
 */
import { $ } from "bun";
import { chmodSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
rmSync(`${root}dist`, { recursive: true, force: true });
await $`bun build src/cli.ts --target=node --format=esm --outfile=dist/cli.js`.cwd(root).quiet();
const out = `${root}dist/cli.js`;
const code = readFileSync(out, "utf8").replace(/^#!.*\n/, "");
writeFileSync(out, `#!/usr/bin/env node\n${code}`);
chmodSync(out, 0o755);
console.log("dist/cli.js");
