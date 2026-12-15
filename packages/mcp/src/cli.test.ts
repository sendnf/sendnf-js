import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";

import { Bridge } from "./bridge";

const ROOT = path.resolve(import.meta.dir, "..");
const CLI = path.join(ROOT, "dist/cli.js");
const KEY = "nt_test_contrato";

/**
 * Servidor remoto de mentira com a mesma montagem do de produção (apps/api/src/modules/mcp/server.ts e app.ts): chave no
 * Authorization (401 com JSON de erro da API sem ela), McpServer novo por pedido, transporte Streamable HTTP sem sessão e
 * com resposta em JSON.
 */
let server: ReturnType<typeof Bun.serve>;
const seen: { auth: string | null; protocol: string | null; agent: string | null }[] = [];

beforeAll(() => {
  const build = spawnSync("bun", ["scripts/build.ts"], { cwd: ROOT, encoding: "utf8" });
  if (build.status !== 0) throw new Error(`build falhou: ${build.stderr}`);
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      seen.push({ auth: request.headers.get("authorization"), protocol: request.headers.get("mcp-protocol-version"), agent: request.headers.get("user-agent") });
      if (request.headers.get("authorization") !== `Bearer ${KEY}`) {
        return Response.json({ error: { code: "unauthorized", message: "Chave de API inválida." } }, { status: 401 });
      }
      const mcp = new McpServer({ name: "sendnf", version: "1.0.0" }, { instructions: "SendNF emite notas fiscais brasileiras." });
      mcp.registerTool(
        "lookup_cnpj",
        { title: "Consultar CNPJ", description: "Dados públicos da empresa.", inputSchema: { cnpj: z.string() }, annotations: { readOnlyHint: true } },
        async ({ cnpj }) => ({ content: [{ type: "text", text: `Exemplo Serviços Ltda (${cnpj})` }] }),
      );
      const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      await mcp.connect(transport);
      return transport.handleRequest(request);
    },
  });
});

afterAll(() => server?.stop(true));

const url = () => `http://127.0.0.1:${server.port}/mcp`;

async function connect(apiKey: string) {
  const client = new Client({ name: "teste", version: "1.0.0" });
  const transport = new StdioClientTransport({ command: "node", args: [CLI], env: { PATH: process.env.PATH ?? "", SENDNF_API_KEY: apiKey, SENDNF_MCP_URL: url() }, stderr: "pipe" });
  await client.connect(transport);
  return client;
}

describe("sendnf-mcp (npx) contra um servidor MCP remoto", () => {
  it("lista e chama as ferramentas do remoto pelo stdio, com a chave e a versão do protocolo", async () => {
    const client = await connect(KEY);
    try {
      expect(client.getInstructions()).toBe("SendNF emite notas fiscais brasileiras.");
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name)).toEqual(["lookup_cnpj"]);
      const result = await client.callTool({ name: "lookup_cnpj", arguments: { cnpj: "11222333000181" } });
      expect(result.content).toEqual([{ type: "text", text: "Exemplo Serviços Ltda (11222333000181)" }]);
    } finally {
      await client.close();
    }
    expect(seen.every((request) => request.auth === `Bearer ${KEY}`)).toBe(true);
    expect(seen.at(-1)?.protocol).toBeTruthy();
    expect(seen.at(-1)?.agent).toMatch(/^sendnf-mcp\/\d+\.\d+\.\d+/);
  });

  it("chave recusada vira erro JSON-RPC explicando o que fazer", async () => {
    const error = await connect("nt_test_errada").then(
      async (client) => {
        await client.close();
        return null;
      },
      (caught: unknown) => caught,
    );
    expect(String(error)).toContain("SENDNF_API_KEY");
  });

  it("sem chave, sai com código 1 e diz onde criar a chave", () => {
    const run = spawnSync("node", [CLI], { encoding: "utf8", env: { PATH: process.env.PATH ?? "" }, input: "" });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("app.sendnf.com");
  });

  it("--version mostra a versão do package.json", () => {
    const run = spawnSync("node", [CLI, "--version"], { encoding: "utf8" });
    expect(run.stdout.trim()).toBe(JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")).version);
  });
});

describe("Bridge", () => {
  const collect = () => {
    const lines: string[] = [];
    return { lines, write: (line: string) => lines.push(line) };
  };

  it("notificação (202 sem corpo) não escreve nada", async () => {
    const out = collect();
    const bridge = new Bridge({ apiKey: KEY, url: "https://x.test/mcp", write: out.write, fetch: (async () => new Response(null, { status: 202 })) as unknown as typeof fetch });
    await bridge.handleLine(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }));
    expect(out.lines).toEqual([]);
  });

  it("lê resposta em text/event-stream", async () => {
    const out = collect();
    const sse = `event: message\ndata: {"jsonrpc":"2.0","id":7,"result":{}}\n\n`;
    const bridge = new Bridge({ apiKey: KEY, url: "https://x.test/mcp", write: out.write, fetch: (async () => new Response(sse, { headers: { "Content-Type": "text/event-stream" } })) as unknown as typeof fetch });
    await bridge.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 7, method: "ping" }));
    expect(out.lines.map((line) => JSON.parse(line))).toEqual([{ jsonrpc: "2.0", id: 7, result: {} }]);
  });

  it("rede fora vira erro JSON-RPC para o pedido, e JSON inválido vira parse error", async () => {
    const out = collect();
    const bridge = new Bridge({ apiKey: KEY, url: "https://x.test/mcp", write: out.write, fetch: (async () => { throw new Error("ECONNREFUSED"); }) as unknown as typeof fetch });
    await bridge.handleLine(JSON.stringify({ jsonrpc: "2.0", id: "a", method: "tools/list" }));
    await bridge.handleLine("{não é json");
    const [network, parse] = out.lines.map((line) => JSON.parse(line));
    expect(network).toMatchObject({ id: "a", error: { code: -32000 } });
    expect(network.error.message).toContain("ECONNREFUSED");
    expect(parse).toMatchObject({ id: null, error: { code: -32700 } });
  });

  it("429 do servidor vira erro com a explicação, sem repassar o corpo da API", async () => {
    const out = collect();
    const bridge = new Bridge({ apiKey: KEY, url: "https://x.test/mcp", write: out.write, fetch: (async () => Response.json({ error: { code: "rate_limited" } }, { status: 429 })) as unknown as typeof fetch });
    await bridge.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call" }));
    expect(JSON.parse(out.lines[0] ?? "{}")).toMatchObject({ id: 1, error: { code: -32000, data: { status: 429 } } });
  });
});

describe("server.json (registro oficial de MCP)", () => {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const serverJson = JSON.parse(readFileSync(path.join(ROOT, "server.json"), "utf8"));

  it("bate com o package.json: nome (mcpName), versão do pacote do npm", () => {
    expect(serverJson.name).toBe(pkg.mcpName);
    // A versão do servidor no registro é própria: io.github.sendnf/sendnf já está lá em 1.0.0 (só o remoto, publicado do
    // repositório público sendnf/sendnf-mcp em 28/10/2026). Toda publicação nova precisa de versão maior.
    expect(Bun.semver.order(serverJson.version, "1.0.0")).toBe(1);
    expect(serverJson.packages).toHaveLength(1);
    expect(serverJson.packages[0]).toMatchObject({ registryType: "npm", identifier: pkg.name, version: pkg.version, transport: { type: "stdio" } });
    expect(serverJson.description.length).toBeLessThanOrEqual(100);
    expect(serverJson.remotes[0].url).toBe("https://api.sendnf.com/mcp");
  });
});
