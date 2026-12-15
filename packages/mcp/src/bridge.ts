/**
 * Ponte stdio <-> servidor MCP remoto do SendNF (Streamable HTTP, sem sessão, respostas em JSON).
 *
 * Cada mensagem JSON-RPC que o cliente (Claude Desktop, Cursor...) escreve no stdin vira um POST para
 * https://api.sendnf.com/mcp com a chave de API no header Authorization; a resposta volta no stdout, uma por linha.
 * As ferramentas, as instruções e as regras (escopo da chave, modo teste/produção, aprovação humana) são as do
 * servidor remoto: este pacote não guarda estado nem reimplementa nada.
 */

export const DEFAULT_URL = "https://api.sendnf.com/mcp";

type JsonRpcId = string | number | null;
type JsonRpcMessage = { jsonrpc?: string; id?: JsonRpcId; method?: string; result?: unknown; error?: unknown };

export type BridgeOptions = {
  apiKey: string;
  url?: string;
  userAgent?: string;
  fetch?: typeof fetch;
  /** Recebe cada linha de resposta (JSON sem quebra de linha). */
  write: (line: string) => void;
  /** Mensagens de diagnóstico (vão para o stderr, que o cliente MCP mostra no log). */
  log?: (message: string) => void;
  timeoutMs?: number;
};

const isRequest = (message: JsonRpcMessage) => typeof message.method === "string" && message.id !== undefined && message.id !== null;

function errorReply(id: JsonRpcId, code: number, message: string, data?: unknown) {
  return JSON.stringify({ jsonrpc: "2.0", id, error: { code, message, ...(data === undefined ? {} : { data }) } });
}

function isJsonRpc(body: string): boolean {
  try {
    const parsed = JSON.parse(body) as JsonRpcMessage | JsonRpcMessage[];
    return (Array.isArray(parsed) ? parsed : [parsed]).every((message) => message?.jsonrpc === "2.0");
  } catch {
    return false;
  }
}

/** Lê um corpo text/event-stream e devolve o JSON de cada evento `data:`. */
function sseMessages(body: string): string[] {
  const out: string[] = [];
  for (const block of body.split(/\r?\n\r?\n/)) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).replace(/^ /, ""))
      .join("\n");
    if (data.trim()) out.push(data);
  }
  return out;
}

export class Bridge {
  private readonly url: string;
  private readonly fetchImpl: typeof fetch;
  private protocolVersion: string | null = null;

  constructor(private readonly options: BridgeOptions) {
    this.url = options.url ?? DEFAULT_URL;
    this.fetchImpl = options.fetch ?? fetch;
  }

  /** Trata uma linha do stdin. Nunca lança: erro de rede ou HTTP vira erro JSON-RPC para quem perguntou. */
  async handleLine(line: string): Promise<void> {
    const text = line.trim();
    if (!text) return;
    let parsed: JsonRpcMessage | JsonRpcMessage[];
    try {
      parsed = JSON.parse(text) as JsonRpcMessage | JsonRpcMessage[];
    } catch {
      this.options.write(errorReply(null, -32700, "JSON inválido na entrada do sendnf-mcp."));
      return;
    }
    const messages = Array.isArray(parsed) ? parsed : [parsed];
    const requests = messages.filter(isRequest);
    try {
      const response = await this.fetchImpl(this.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          "User-Agent": this.options.userAgent ?? "sendnf-mcp",
          ...(this.protocolVersion ? { "MCP-Protocol-Version": this.protocolVersion } : {}),
        },
        body: text,
        signal: AbortSignal.timeout(this.options.timeoutMs ?? 120_000),
      });
      const body = await response.text();
      // Erro HTTP com corpo JSON-RPC (o transporte do servidor recusou a mensagem) segue para o cliente; qualquer
      // outro (401 da chave, 429, 5xx do proxy) vira erro JSON-RPC com a explicação.
      if (!response.ok && !isJsonRpc(body)) {
        this.failAll(requests, response.status, body);
        return;
      }
      const type = response.headers.get("content-type") ?? "";
      const replies = type.includes("text/event-stream") ? sseMessages(body) : body.trim() ? [body.trim()] : [];
      for (const reply of replies) {
        this.remember(reply);
        this.options.write(JSON.stringify(JSON.parse(reply)));
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.options.log?.(`sendnf-mcp: falha ao falar com ${this.url}: ${reason}`);
      for (const request of requests) {
        this.options.write(errorReply(request.id ?? null, -32000, `Não consegui falar com o SendNF (${this.url}): ${reason}. Confira a internet e tente de novo.`));
      }
    }
  }

  /** Guarda a versão do protocolo combinada no initialize, para mandar nas próximas chamadas. */
  private remember(reply: string) {
    try {
      const message = JSON.parse(reply) as JsonRpcMessage;
      const version = (message.result as { protocolVersion?: unknown } | undefined)?.protocolVersion;
      if (typeof version === "string") this.protocolVersion = version;
    } catch {
      // resposta que não é JSON: o cliente recebe como veio
    }
  }

  private failAll(requests: JsonRpcMessage[], status: number, body: string) {
    const message =
      status === 401
        ? "Chave de API do SendNF recusada (401). Confira SENDNF_API_KEY: crie a chave em app.sendnf.com › Desenvolvedores (nt_test_ para teste, nt_live_ para notas reais)."
        : status === 429
          ? "Muitas chamadas ao SendNF em pouco tempo (429). Espere um pouco e tente de novo."
          : `O SendNF respondeu HTTP ${status}.`;
    this.options.log?.(`sendnf-mcp: HTTP ${status} de ${this.url}: ${body.slice(0, 300)}`);
    for (const request of requests) this.options.write(errorReply(request.id ?? null, -32000, message, { status }));
  }
}
