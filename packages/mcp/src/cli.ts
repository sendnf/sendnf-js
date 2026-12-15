import { createInterface } from "node:readline";

import pkg from "../package.json" with { type: "json" };
import { Bridge, DEFAULT_URL } from "./bridge";

const HELP = `sendnf-mcp ${pkg.version}: servidor MCP do SendNF por stdio (emitir NFS-e, NFC-e e NF-e pela IA).

Uso (o cliente MCP é quem roda):
  SENDNF_API_KEY=nt_test_... npx -y @sendnf/mcp

Variáveis de ambiente:
  SENDNF_API_KEY   chave de API do SendNF (obrigatória). nt_test_ = homologação, nt_live_ = notas reais.
  SENDNF_MCP_URL   endereço do servidor MCP remoto (padrão ${DEFAULT_URL}).

Opções:
  --url <endereço>  o mesmo que SENDNF_MCP_URL
  --version         mostra a versão
  --help            mostra esta ajuda

Documentação: https://sendnf.com/mcp/`;

export async function main(argv: string[], env: NodeJS.ProcessEnv): Promise<number> {
  if (argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(`${HELP}\n`);
    return 0;
  }
  if (argv.includes("--version") || argv.includes("-v")) {
    process.stdout.write(`${pkg.version}\n`);
    return 0;
  }
  const urlFlag = argv.indexOf("--url");
  const url = (urlFlag >= 0 ? argv[urlFlag + 1] : undefined) ?? env.SENDNF_MCP_URL ?? DEFAULT_URL;
  const apiKey = env.SENDNF_API_KEY?.trim() ?? "";
  if (!apiKey.startsWith("nt_")) {
    process.stderr.write(
      "sendnf-mcp: defina SENDNF_API_KEY com a chave de API do SendNF (começa com nt_test_ ou nt_live_). Crie a chave em app.sendnf.com › Desenvolvedores. Veja https://sendnf.com/mcp/\n",
    );
    return 1;
  }

  const bridge = new Bridge({
    apiKey,
    url,
    userAgent: `sendnf-mcp/${pkg.version} (node ${process.version})`,
    write: (line) => process.stdout.write(`${line}\n`),
    log: (message) => process.stderr.write(`${message}\n`),
  });

  // Mensagens em paralelo: uma emissão que espera o governo (até ~25 s) não segura um ping ou um tools/list.
  const pending = new Set<Promise<void>>();
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of input) {
    const task = bridge.handleLine(line).finally(() => pending.delete(task));
    pending.add(task);
  }
  await Promise.all(pending);
  return 0;
}

main(process.argv.slice(2), process.env).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(`sendnf-mcp: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  },
);
