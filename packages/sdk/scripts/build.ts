/**
 * Build do pacote publicado no npm: ESM (dist/index.js) e tipos pelo tsc, CommonJS (dist/index.cjs) pelo bun.
 * Sem dependências em tempo de execução: o resultado roda no Node 20+, Bun, Deno e navegadores.
 */
import { $ } from "bun";
import { copyFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
rmSync(`${root}dist`, { recursive: true, force: true });
await $`bunx tsc -p tsconfig.build.json`.cwd(root);
await $`bun build src/index.ts --format=cjs --target=node --outfile=dist/index.cjs`.cwd(root).quiet();
copyFileSync(`${root}dist/index.d.ts`, `${root}dist/index.d.cts`);
console.log("dist/: index.js (ESM), index.cjs (CommonJS), index.d.ts e index.d.cts");
