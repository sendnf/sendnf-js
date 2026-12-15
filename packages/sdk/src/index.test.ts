import { describe, expect, it } from "bun:test";
import { createHmac } from "node:crypto";

import { onboardingEvent, SendNF, SendNFError, verifyWebhook } from "./index";

describe("SendNF client", () => {
  it("sends the key, idempotency key and wait query, and turns API errors into SendNFError", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const sendnf = new SendNF({
      apiKey: "nt_test_abc",
      baseUrl: "https://api.test/",
      fetch: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return calls.length === 1
          ? new Response(JSON.stringify({ id: "doc", status: "authorized" }), { status: 201 })
          : new Response(JSON.stringify({ error: { code: "fiscal_profile_invalid", message: "CPF inválido", field: "taker.document" } }), { status: 422 });
      }) as typeof fetch,
    });

    const document = await sendnf.nfse.create({ company_id: "c", items: [{ description: "x", unit_amount: 100 }] }, { idempotencyKey: "k1", waitSeconds: 20 });
    expect(document.status).toBe("authorized");
    expect(calls[0]?.url).toBe("https://api.test/v1/nfse?wait=20");
    expect((calls[0]?.init.headers as Record<string, string>)["Idempotency-Key"]).toBe("k1");
    expect((calls[0]?.init.headers as Record<string, string>).Authorization).toBe("Bearer nt_test_abc");
    expect(sendnf.mode).toBe("test");

    const error = await sendnf.nfse.preview({ company_id: "c", items: [] }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SendNFError);
    expect(error).toMatchObject({ status: 422, field: "taker.document" });
  });

  it("substitutes a note (cancelar parcialmente) and asks for fiscal analysis on a late cancellation", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const sendnf = new SendNF({
      apiKey: "nt_test_abc",
      baseUrl: "https://api.test",
      fetch: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return new Response(JSON.stringify({ id: "nova", status: "authorized", original: { id: "doc 1", status: "cancelled" } }), { status: 201 });
      }) as typeof fetch,
    });

    const replacement = await sendnf.documents.substitute("doc 1", { items: [{ description: "Corte", unit_amount: 4000 }], reason: "Valor cobrado a maior, o certo é R$ 40,00" }, { waitSeconds: 25 });
    expect(replacement.original.status).toBe("cancelled");
    expect(calls[0]?.url).toBe("https://api.test/v1/documents/doc%201/substitute?wait=25");
    expect(JSON.parse(String(calls[0]?.init.body))).toMatchObject({ reason: "Valor cobrado a maior, o certo é R$ 40,00" });

    await sendnf.documents.cancel("doc", { reason: "Serviço não prestado, cliente desistiu", reason_code: 2, fiscal_analysis: true });
    expect(calls[1]?.url).toBe("https://api.test/v1/documents/doc/cancel");
    expect(JSON.parse(String(calls[1]?.init.body))).toMatchObject({ fiscal_analysis: true, reason_code: 2 });
  });

  it("previews and issues a NF-e ABI (venda de imóvel) and lists by kind", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const sendnf = new SendNF({
      apiKey: "nt_test_abc",
      baseUrl: "https://api.test",
      fetch: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return new Response(JSON.stringify(calls.length === 1 ? { ok: true, problems: [] } : calls.length === 2 ? { id: "abi", object: "nfeabi", status: "pending" } : { data: [], total: 0, limit: 20, offset: 0 }), { status: 200 });
      }) as typeof fetch,
    });
    const sale = {
      company_id: "c",
      modality: { operation: "01", nature: "01", detail: "02" },
      sellers: [{ document: "12345678000195", name: "Construtora Exemplo", ibs_cbs_contributor: "1" as const }],
      buyers: [{ document: "52998224725", name: "Maria Compradora", email: "maria@example.com" }],
      property: { type: "1" as const, species: "03", framing: "02", address: { street: "Rua A", ibge_city_code: "3550308", city: "São Paulo", uf: "SP" } },
      total: 50_000_000,
      instrument: { type: "03", date: "2027-03-02" },
      tax: { cst: "000", class_trib: "000001", base: 50_000_000, ibs_uf: { rate: 0.1, amount: 50_000 }, ibs_mun: { rate: 0, amount: 0 }, cbs: { rate: 0.9, amount: 450_000 } },
    };

    expect((await sendnf.nfeabi.preview(sale)).ok).toBe(true);
    expect(calls[0]?.url).toBe("https://api.test/v1/nfeabi/preview");
    const issued = await sendnf.nfeabi.create(sale, { idempotencyKey: "abi-1", waitSeconds: 10 });
    expect(issued.object).toBe("nfeabi");
    expect(calls[1]?.url).toBe("https://api.test/v1/nfeabi?wait=10");
    expect((calls[1]?.init.headers as Record<string, string>)["Idempotency-Key"]).toBe("abi-1");
    expect(JSON.parse(String(calls[1]?.init.body))).toMatchObject({ total: 50_000_000, buyers: [{ email: "maria@example.com" }] });
    await sendnf.documents.list({ kind: "nfeabi" });
    expect(calls[2]?.url).toBe("https://api.test/v1/documents?kind=nfeabi");
  });

  it("refuses keys that are not SendNF keys", () => {
    expect(() => new SendNF({ apiKey: "sk_live_x" })).toThrow();
  });
});

describe("verifyWebhook", () => {
  const secret = `whsec_${Buffer.from("segredo-de-teste-123456").toString("base64")}`;
  const sign = (id: string, timestamp: string, body: string) =>
    `v1,${createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`${id}.${timestamp}.${body}`).digest("base64")}`;

  it("accepts a valid signature and rejects tampered bodies and old timestamps", async () => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify({ type: "document.authorized" });
    const signature = sign("evt_1", timestamp, body);

    expect(await verifyWebhook({ secret, id: "evt_1", timestamp, signature, body })).toBe(true);
    expect(await verifyWebhook({ secret, id: "evt_1", timestamp, signature, body: `${body} ` })).toBe(false);
    expect(await verifyWebhook({ secret, id: "evt_1", timestamp: "1000", signature: sign("evt_1", "1000", body), body })).toBe(false);
  });
});

describe("platform helpers", () => {
  it("finds companies by external_id, filters notes by it and reads the usage per company", async () => {
    const urls: string[] = [];
    const sendnf = new SendNF({
      apiKey: "nt_test_abc",
      baseUrl: "https://api.test",
      fetch: (async (url: string) => {
        urls.push(url);
        if (url.includes("usage.csv")) return new Response("company_id,external_id\r\nc1,loja-1\r\n", { status: 200 });
        return new Response(JSON.stringify({ id: "c1", external_id: "loja 1", data: [] }), { status: 200 });
      }) as typeof fetch,
    });

    expect((await sendnf.companies.getByExternalId("loja 1")).external_id).toBe("loja 1");
    await sendnf.companies.list({ external_id: "loja-1" });
    await sendnf.documents.list({ company_external_id: "loja-1" });
    await sendnf.usage.byCompany({ from: "2026-10-01", to: "2026-11-01" });
    const csv = await sendnf.usage.csv({ from: "2026-10", to: "2026-11" });

    expect(urls).toEqual([
      "https://api.test/v1/companies/by-external-id/loja%201",
      "https://api.test/v1/companies?external_id=loja-1",
      "https://api.test/v1/documents?company_external_id=loja-1",
      "https://api.test/v1/usage?group_by=company&from=2026-10-01&to=2026-11-01",
      "https://api.test/v1/usage.csv?from=2026-10&to=2026-11",
    ]);
    expect(csv).toContain("loja-1");
  });
});

describe("white label and onboarding links", () => {
  it("creates onboarding links and manages the brand", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const sendnf = new SendNF({
      apiKey: "nt_live_abc",
      baseUrl: "https://api.test",
      fetch: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return new Response(JSON.stringify({ url: "https://painel.test/embed/onboarding?token=onb_x", expires_at: "2026-10-23T00:00:00Z" }), { status: 201 });
      }) as typeof fetch,
    });

    const link = await sendnf.companies.createOnboardingLink("emp 1", { return_url: "https://app.test/volta" });
    expect(link.url).toContain("/embed/onboarding?token=");
    expect(calls[0]?.url).toBe("https://api.test/v1/companies/emp%201/onboarding-links");
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ return_url: "https://app.test/volta" });

    await sendnf.branding.update({ enabled: true, brand_name: "Sua Plataforma", allowed_origins: ["https://app.test"] });
    await sendnf.branding.setupDomain("notas.suaplataforma.com.br");
    expect(calls[1]).toMatchObject({ url: "https://api.test/v1/branding", init: { method: "PATCH" } });
    expect(calls[2]?.url).toBe("https://api.test/v1/branding/domain");
  });

  it("reads the go-live status, note events and manages webhooks", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const sendnf = new SendNF({
      apiKey: "nt_test_abc",
      baseUrl: "https://api.test",
      fetch: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return init.method === "DELETE" ? new Response(null, { status: 204 }) : new Response(JSON.stringify({ data: [], companies: [] }), { status: 200 });
      }) as typeof fetch,
    });

    await sendnf.goLive.status();
    await sendnf.documents.events("doc 1");
    await sendnf.companies.importInvoice("<xml/>");
    await sendnf.companies.importInvoice("<xml/>", "emp 1");
    await sendnf.webhooks.create({ url: "https://app.test/hooks", events: ["document.failed"] });
    await sendnf.webhooks.remove("wh 1");
    await sendnf.webhooks.redeliver("del 1");

    expect(calls.map((call) => `${call.init.method} ${call.url}`)).toEqual([
      "GET https://api.test/v1/go-live",
      "GET https://api.test/v1/documents/doc%201/events",
      "POST https://api.test/v1/companies/import-invoice",
      "POST https://api.test/v1/companies/emp%201/import-invoice",
      "POST https://api.test/v1/webhooks",
      "DELETE https://api.test/v1/webhooks/wh%201",
      "POST https://api.test/v1/webhooks/deliveries/del%201/redeliver",
    ]);
    expect(JSON.parse(String(calls[4]?.init.body))).toEqual({ url: "https://app.test/hooks", events: ["document.failed"] });
  });

  it("accepts onboarding events only from the onboarding origin", () => {
    const data = { type: "sendnf:completed", company_id: "c1", ready: true, missing: [] };
    expect(onboardingEvent({ origin: "https://painel.test", data }, "https://painel.test")).toEqual(data as never);
    expect(onboardingEvent({ origin: "https://evil.test", data }, "https://painel.test")).toBeNull();
    expect(onboardingEvent({ origin: "https://painel.test", data: { type: "outro", company_id: "c1" } }, "https://painel.test")).toBeNull();
    expect(onboardingEvent({ origin: "https://painel.test", data: "texto" }, "https://painel.test")).toBeNull();
  });
});
