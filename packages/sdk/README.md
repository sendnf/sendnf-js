# @sendnf/sdk

SDK oficial em TypeScript/JavaScript da API do [SendNF](https://sendnf.com) para emitir **nota fiscal eletrônica** pelo
seu ERP, PDV, plataforma ou sistema: **NFS-e** (Sistema Nacional e prefeituras), **NFC-e** e **NF-e** modelo 55.
Cadastro da empresa pelo CNPJ, pré-emissão (a nota é montada e validada no layout oficial sem transmitir), emissão,
consulta, PDF e XML, cancelamento, substituição, webhooks assinados e ambiente de teste.

- Documentação da API: https://sendnf.com/desenvolvedores/
- Referência rota por rota (OpenAPI): https://sendnf.com/desenvolvedores/api/ e https://sendnf.com/openapi.json
- Emitir conversando com a IA (servidor MCP): https://sendnf.com/mcp/ e o pacote [`@sendnf/mcp`](https://www.npmjs.com/package/@sendnf/mcp)

Sem dependências: usa `fetch`, `AbortSignal.timeout` e Web Crypto, presentes no Node 20+, Bun, Deno e nos navegadores
modernos. Publicado em ESM e CommonJS, com os tipos.

> **Quem define o imposto é a empresa e o contador dela.** Regime, código de serviço, alíquotas, CST/CSOSN e
> cClassTrib do IBS/CBS vêm do cadastro da empresa ou do pedido. O SendNF aplica esses dados, confere com a lei, as
> tabelas oficiais e a calculadora oficial da Receita, e barra a nota fora da regra com o motivo, antes de ir ao governo.

## Instalar

```bash
npm install @sendnf/sdk
# ou: pnpm add @sendnf/sdk · yarn add @sendnf/sdk · bun add @sendnf/sdk
```

```ts
import { SendNF } from '@sendnf/sdk';          // ESM
// const { SendNF } = require('@sendnf/sdk');  // CommonJS
```

## Autenticar com a chave de API

Crie a chave no painel (app.sendnf.com › Desenvolvedores) e guarde numa variável de ambiente, nunca no código nem no
navegador. Ela vai no header `Authorization: Bearer …` de cada chamada.

```ts
const sendnf = new SendNF({ apiKey: process.env.SENDNF_API_KEY! });

console.log(sendnf.mode);     // "test" ou "live", pelo prefixo da chave
const me = await sendnf.me(); // { account_id, mode, role, company_id }
```

| Opção | Padrão | Para quê |
|---|---|---|
| `apiKey` | obrigatória | Começa com `nt_test_` ou `nt_live_`; outra coisa lança erro na hora. |
| `baseUrl` | `https://api.sendnf.com` | Outro endereço da API. |
| `fetch` | `fetch` global | Uma implementação própria (testes, proxy). |
| `timeoutMs` | `40000` | Tempo máximo de cada requisição. |

Uma chave pode ser restrita a uma empresa no painel: ela só enxerga e emite por essa empresa.

## Ambiente de teste

| Chave | Ambiente | O que acontece |
|---|---|---|
| `nt_test_…` | Homologação | Notas sem valor fiscal, no ambiente de teste do governo. Use para desenvolver e para a nota de teste. |
| `nt_live_…` | Produção | Notas de verdade. Cada empresa só emite depois de ativada (veja [Passar para produção](#passar-para-produção)). |

Tudo o que a chave de teste cria (notas, webhooks, exportações) fica separado do que é de produção. Quando o ambiente de
teste do governo não atende a empresa ou a cidade, a NFS-e de teste termina **simulada** (`simulation: true`,
`access_key` começando com `SIMULACAO-`); para receber a falha no lugar, envie `simulation: 'never'`.

Valores em dinheiro vão sempre em **centavos** (`unit_amount: 50000` = R$ 500,00). Alíquota de ISS em centésimos de ponto
percentual (`iss_rate: 200` = 2%). Os exemplos abaixo usam dados fictícios.

## Empresas

### Cadastrar pelo CNPJ

Só o CNPJ é obrigatório: razão social, endereço, regime e CNAE vêm da Receita, e o SendNF descobre o sistema de NFS-e da cidade.

```ts
const empresa = await sendnf.companies.create({
  cnpj: '11.222.333/0001-81',
  default_service_code: '010101', // opcional
  default_iss_rate: 200,          // opcional
  external_id: 'lojista-8812',    // id da empresa no seu sistema (único na conta, até 100 caracteres)
  metadata: { segmento: 'servicos' }, // JSON livre, até 4 KB e 50 chaves
});
```

Antes de cadastrar, dá para consultar os dados públicos e os códigos de serviço sugeridos:

```ts
const dados = await sendnf.companies.lookup('11222333000181');
const codigos = await sendnf.serviceCodes.search('consultoria');
```

Outras operações:

```ts
await sendnf.companies.list();                                // { data: Company[] }
await sendnf.companies.list({ external_id: 'lojista-8812' }); // filtro pelo seu id
await sendnf.companies.get(empresa.id);
await sendnf.companies.getByExternalId('lojista-8812');
await sendnf.companies.update(empresa.id, { municipal_registration: '123456', external_id: null }); // null apaga
```

Já emitia em outro sistema? Mande o XML de uma nota antiga para criar a empresa (ou completar uma existente) com inscrições, códigos e numeração:

```ts
const criada = await sendnf.companies.importInvoice(xmlDaNotaAntiga);             // cria
const completada = await sendnf.companies.importInvoice(xmlDaNotaAntiga, empresa.id); // completa
console.log(completada.applied); // campos aproveitados
```

### Certificado A1

O `.pfx` vai em base64. O SendNF confere CNPJ e validade e guarda cifrado.

```ts
import { readFile } from 'node:fs/promises';

const pfx = await readFile('certificado.pfx');
const cert = await sendnf.companies.uploadCertificate(empresa.id, {
  pfx_base64: pfx.toString('base64'),
  password: process.env.SENHA_PFX!,
});
console.log(cert.subject, cert.not_after);
```

### O que falta para emitir

```ts
const checklist = await sendnf.companies.readiness(empresa.id);
```

Cada item pendente vem com um guia de como conseguir o dado (certificado, inscrição municipal, CSC da NFC-e, senha da prefeitura…).

## NFS-e

### Pré-emissão

Mesmo corpo da emissão, mas nada é transmitido: a nota é montada, assinada e validada no layout oficial (XSD nacional ou provedor da prefeitura). Cada problema vem com explicação e guia.

```ts
const previa = await sendnf.nfse.preview({
  company_id: empresa.id,
  taker: { document: '529.982.247-25', name: 'Maria Silva', email: 'maria@exemplo.com' },
  items: [{ description: 'Consultoria', unit_amount: 50000 }],
});

if (!previa.ok) {
  for (const p of previa.problems) console.log(p.code, p.message, p.guide?.title);
}
```

### Emissão (esperando o resultado)

`waitSeconds` faz a resposta esperar o resultado (até ~25 s). A `idempotencyKey` garante que a mesma nota não sai duas vezes se você repetir a chamada.

```ts
const nota = await sendnf.nfse.create(
  {
    company_id: empresa.id,
    reference: 'pedido-1042',
    taker: { document: '529.982.247-25', name: 'Maria Silva', email: 'maria@exemplo.com' },
    items: [{ description: 'Consultoria', unit_amount: 50000 }],
  },
  { idempotencyKey: 'pedido-1042', waitSeconds: 25 },
);

console.log(nota.status, nota.nfse_number, nota.urls.pdf);
```

Sem `waitSeconds`, a nota volta `pending` na hora e o resultado chega por [webhook](#webhooks) ou por `documents.get`.

| `status` | Significado |
|---|---|
| `pending` | Na fila. Se o órgão não respondeu, `next_attempt_at` diz quando o SendNF tenta de novo e `last_error` diz por quê. |
| `processing` | Sendo transmitida. |
| `authorized` | Autorizada; PDF e XML disponíveis. |
| `rejected` | Recusada; `rejections` traz código e mensagem. Corrija e emita outra. |
| `blocked` | Falta um dado da empresa (`blocked_reason`). Volta sozinha quando o dado chega. |
| `failed` | O órgão não respondeu em nenhuma tentativa. Nada foi emitido; use `retry`. |
| `contingency` | NFC-e emitida em contingência; é transmitida depois. |
| `cancel_requested` / `cancelled` | Cancelamento em andamento / registrado. |

## NFC-e

```ts
import type { NfceInput } from '@sendnf/sdk';

const venda: NfceInput = {
  company_id: empresa.id,
  reference: 'venda-77',
  customer: { document: '529.982.247-25', name: 'Maria Silva' }, // opcional
  items: [{ code: 'SKU-1', description: 'Camiseta', quantity: 2, unit_amount: 4990, ncm: '61091000' }],
  payments: [{ method: 'pix', amount: 9980 }],
};

const previa = await sendnf.nfce.preview(venda); // valida sem transmitir
const cupom = await sendnf.nfce.create(venda, { idempotencyKey: 'venda-77', waitSeconds: 25 });
```

A primeira NFC-e emitida liga a NFC-e da empresa; ela precisa de inscrição estadual e CSC (veja `companies.readiness`).

`payments[].method`: `cash`, `pix`, `credit_card`, `debit_card`, `voucher` ou `other`.

## NF-e (modelo 55)

Venda de mercadoria para empresa ou pessoa (dentro ou fora do estado), entrada e devolução. No Simples Nacional e no MEI
vai o CSOSN; no Lucro Presumido e Real, os CST e as alíquotas de ICMS, PIS e COFINS que a empresa e o contador definiram.

```ts
import type { NfeInput } from '@sendnf/sdk';

const pedido: NfeInput = {
  company_id: empresa.id,
  reference: 'pedido-5501',
  recipient: {
    document: '11.222.333/0001-81',
    name: 'Comercial Exemplo Ltda',
    email: 'compras@exemplo.com.br', // recebe o DANFE e o XML
    state_registration: '123456789110',
    address: { zip: '01310-100', number: '1000' },
  },
  items: [{ description: 'Camiseta', quantity: 10, unit_amount: 4990, ncm: '61091000', cfop: '5102', csosn: '102' }],
  freight: 3000,
  payments: [{ method: 'pix', amount: 52900 }],
};

const previa = await sendnf.nfe.preview(pedido); // valida no XSD sem transmitir
const nfe = await sendnf.nfe.create(pedido, { idempotencyKey: 'pedido-5501', waitSeconds: 25 });

// Carta de correção (não vale para valor, destinatário, data nem quantidade)
await sendnf.nfe.correct(nfe.id, { text: 'Corrigido o endereço de entrega: Rua das Flores, 100, Centro' });
```

## NF-e ABI (venda de imóvel)

Nota fiscal de alienação de bens imóveis (modelo 77), obrigatória a partir de 01/03/2027. Por enquanto só para contas
liberadas: as demais recebem 404. Os códigos (`modality`, `property.species`, `instrument.type`, `payments[].method`)
são os de 2 dígitos da Tabela de Códigos da NT 2026.001. A empresa que emite tem de estar entre os vendedores.
Você informa o preço, a classificação e os redutores do imóvel; a base e os valores do IBS/CBS seguem a fórmula do
autorizador, pelas alíquotas da data do instrumento, e voltam na prévia. Se você informar algum valor, ele precisa bater.

```ts
import type { NfeAbiInput } from '@sendnf/sdk';

const venda: NfeAbiInput = {
  company_id: empresa.id,
  reference: 'contrato-114',
  modality: { operation: '01', nature: '01', detail: '02' }, // alienação, compra e venda, definitiva
  sellers: [{ document: '12.345.678/0001-95', name: 'Construtora Exemplo', ibs_cbs_contributor: '1' }],
  buyers: [{ document: '529.982.247-25', name: 'Maria Silva', email: 'maria@example.com' }], // e-mail: recebe o DANFE-ABI e o XML
  property: { type: '1', species: '03', framing: '02', address: { street: 'Rua das Flores', number: '100', ibge_city_code: '3550308', city: 'São Paulo', uf: 'SP' }, from_development: false },
  total: 50_000_000, // R$ 500.000,00
  adjustment_reducer: { initial: 20_000_000 }, // redutor de ajuste do imóvel; { initial: 0 } = não há
  instrument: { type: '03', date: '2027-03-02' }, // escritura pública
  tax: { cst: '200', class_trib: '200046' }, // venda de imóvel, redução de 50%
};

const previa = await sendnf.nfeabi.preview(venda); // valida sem transmitir
const nota = await sendnf.nfeabi.create(venda, { idempotencyKey: 'contrato-114', waitSeconds: 25 });
```

## Consultar notas

```ts
const nota = await sendnf.documents.get(id);
const { data, total } = await sendnf.documents.list({
  company_external_id: 'lojista-8812',
  status: 'authorized',
  kind: 'nfse',
  created_from: '2026-10-01',
  created_to: '2026-11-01',
  limit: 50,
});
const { data: linhaDoTempo } = await sendnf.documents.events(id);

const pdf = await sendnf.documents.pdf(id); // ArrayBuffer (pede a chave)
const xml = await sendnf.documents.xml(id); // string

// Para entregar a uma pessoa: links assinados que abrem no navegador sem login (valem 7 dias)
console.log(nota.urls.pdf_public, nota.urls.xml_public);

// Nota pending, blocked (depois de corrigir o dado) ou failed: transmite agora e espera até ~25 s
const { queued, document } = await sendnf.documents.retry(id);
```

## Cancelar

```ts
const r = await sendnf.documents.cancel(id, { reason: 'Serviço não prestado, pedido cancelado pelo cliente' });
// r.status: "cancelled" | "denied" | "analysis_requested"

if (r.deadline_expired) {
  // NFS-e Nacional fora do prazo da prefeitura: peça análise fiscal
  await sendnf.documents.cancel(id, { reason: 'Serviço não prestado, pedido cancelado pelo cliente', fiscal_analysis: true });
}

const xmlDoCancelamento = await sendnf.documents.cancellationXml(id);
```

NFC-e só pode ser cancelada em até 30 minutos depois da autorização. `nota.cancellation` diz se o cancelamento é permitido agora e até quando.

## Substituir (corrigir uma NFS-e)

Para corrigir valor ou dados de uma NFS-e autorizada (inclusive "cancelar parcialmente"), emita a substituta: a original é cancelada por substituição quando a nova é autorizada. Primeiro veja se é possível e pegue o rascunho preenchido:

```ts
const sub = await sendnf.documents.substitution(id);

if (sub.allowed && sub.draft) {
  const nova = await sendnf.documents.substitute(
    id,
    { ...sub.draft, items: [{ description: 'Consultoria (valor corrigido)', unit_amount: 40000 }], reason: 'Valor do serviço informado errado na nota original', reason_code: '01' },
    { idempotencyKey: `subst-${id}`, waitSeconds: 25 },
  );
  console.log(nova.status, nova.original.status);
} else {
  console.log(sub.reason);
}
```

`reason` precisa ter de 15 a 255 caracteres; os códigos válidos de `reason_code` vêm em `sub.reasons`.

> **São Paulo (capital) não aceita substituição pelo sistema da prefeitura.** Lá, `substitution()` volta `allowed: false`: cancele a nota e emita uma nova com os dados certos.

## Passar para produção

Com chave `nt_live_`, cada empresa só emite depois de ativada: checklist completo, uma nota de teste (homologação) autorizada e a confirmação de um administrador no painel, em **Produção**. Sem isso, a emissão responde `409 company_not_live`.

```ts
const golive = await sendnf.goLive.status();
for (const c of golive.companies) {
  console.log(c.cnpj, c.state, c.test_passed, c.production.missing);
}
// state: "live" | "ready" | "platform_disabled" | "plan_limit" | "needs_test" | "needs_setup"
```

A ativação em si é feita no painel; o SDK só consulta o estado.

## Uso por empresa

Para plataformas que repassam a cobrança aos próprios clientes: notas por empresa, CNPJ ativo e a parte de cada empresa.

```ts
const mes = await sendnf.usage.current(); // mês corrente

const relatorio = await sendnf.usage.byCompany({ from: '2026-10-01', to: '2026-11-01' }); // `to` exclusivo
for (const linha of relatorio.data) console.log(linha.external_id, linha.active, linha.authorized);

const csv = await sendnf.usage.csv({ from: '2026-10', to: '2026-11' });
```

## Webhooks

Os endpoints são do modo da chave (teste ou produção) e só chaves da conta toda os gerenciam.

```ts
const endpoint = await sendnf.webhooks.create({
  url: 'https://app.suaempresa.com.br/webhooks/sendnf',
  events: ['document.authorized', 'document.rejected', 'document.cancelled'], // ou ['*']
});
console.log(endpoint.secret); // whsec_…: só volta aqui, guarde

await sendnf.webhooks.list();
await sendnf.webhooks.deliveries(endpoint.id);
await sendnf.webhooks.redeliver(deliveryId);
await sendnf.webhooks.test(); // envia um document.authorized de teste
await sendnf.webhooks.remove(endpoint.id);
```

Eventos: `document.created`, `document.authorized`, `document.rejected`, `document.blocked`, `document.failed`, `document.contingency`, `document.cancelled`, `document.cancel_denied`, `document.interrupted`, `certificate.expiring`, `certificate.expired`.

### Verificar a assinatura

Cada entrega traz os headers `webhook-id`, `webhook-timestamp` e `webhook-signature` (HMAC-SHA256 no padrão Standard Webhooks). Verifique com o **corpo cru**, antes de fazer `JSON.parse`. Entregas com mais de 5 minutos são recusadas (`toleranceSeconds` muda isso).

```ts
import express from 'express';
import { verifyWebhook } from '@sendnf/sdk';

const app = express();

app.post('/webhooks/sendnf', express.text({ type: '*/*' }), async (req, res) => {
  const ok = await verifyWebhook({
    secret: process.env.SENDNF_WEBHOOK_SECRET!,
    id: req.header('webhook-id')!,
    timestamp: req.header('webhook-timestamp')!,
    signature: req.header('webhook-signature')!,
    body: req.body,
  });
  if (!ok) return res.sendStatus(400);

  const event = JSON.parse(req.body);
  switch (event.type) {
    case 'document.authorized':
      await marcarNotaEmitida(event.data.reference, event.data.urls.pdf);
      break;
    case 'document.rejected':
      await avisarRejeicao(event.data.reference, event.data.rejections);
      break;
  }
  res.sendStatus(204);
});
```

O mesmo evento pode chegar mais de uma vez: use `webhook-id` para ignorar repetidos.

## Para plataformas

Para ERPs, PDVs e sistemas que oferecem nota fiscal aos próprios clientes: cada cliente é uma empresa com `external_id`, e você pode restringir uma chave a uma empresa no painel.

### Whitelabel

```ts
const marca = await sendnf.branding.update({
  enabled: true,
  brand_name: 'Sua Plataforma',
  primary_color: '#0f62fe',
  support_email: 'suporte@suaplataforma.com.br',
  allowed_origins: ['https://app.suaplataforma.com.br'], // quem pode embutir a página de cadastro em iframe
});

// Domínio de envio dos e-mails da nota
const comDns = await sendnf.branding.setupDomain('notas.suaplataforma.com.br');
console.log(comDns.sending_domain?.records); // registros DNS para publicar
await sendnf.branding.verifyDomain();
```

Também: `branding.get()` e `branding.removeDomain()`. O logo pode ir por `logo_url` ou em `logo_base64` (PNG ou JPEG até 150 KB).

### Link de cadastro do lojista

Gere um link curto (24 h por padrão, até 7 dias) da página onde o próprio lojista envia o certificado, preenche inscrição e códigos e vê o que falta, com a sua marca:

```ts
const link = await sendnf.companies.createOnboardingLink(empresa.id, {
  return_url: 'https://app.suaplataforma.com.br/lojistas/42/notas', // para redirecionamento
  expires_in: 86400, // segundos
});
// link.url, link.expires_at
```

Em iframe, a página avisa a janela que a embute por `postMessage`. Use `onboardingEvent` para ler as mensagens com segurança: ele ignora qualquer origem diferente da do link.

```ts
import { onboardingEvent } from '@sendnf/sdk';

const frame = document.createElement('iframe');
frame.src = link.url;
frame.style.cssText = 'width:100%;height:720px;border:0';
document.querySelector('#notas')!.append(frame);

const origin = new URL(link.url).origin;

window.addEventListener('message', (message) => {
  const event = onboardingEvent(message, origin);
  if (!event) return;
  switch (event.type) {
    case 'sendnf:ready':     console.log('falta:', event.missing); break;
    case 'sendnf:resize':    frame.style.height = event.height + 'px'; break;
    case 'sendnf:completed': fecharModal(); if (event.ready) liberarEmissao(event.company_id); break;
    case 'sendnf:closed':    fecharModal(); break;
  }
});
```

| Evento | Quando |
|---|---|
| `sendnf:ready` | A página carregou. Traz `ready` (já emite NFS-e) e `missing`. |
| `sendnf:resize` | A altura do conteúdo mudou (`height`, em pixels). |
| `sendnf:completed` | O lojista clicou em Concluir. Traz `ready` e `missing`. |
| `sendnf:closed` | O lojista fechou sem concluir. |

Gere o link no servidor, na hora em que o lojista abre a tela: a chave de API nunca vai para o navegador.

## Erros

Qualquer resposta de erro da API vira um `SendNFError` com `status` (HTTP), `code`, `message` (em português) e `field` (o campo com problema, quando houver).

```ts
import { SendNFError } from '@sendnf/sdk';

try {
  await sendnf.nfse.create(nota, { idempotencyKey: pedido.id, waitSeconds: 25 });
} catch (error) {
  if (!(error instanceof SendNFError)) throw error;
  switch (error.code) {
    case 'company_not_live': // chave nt_live_ numa empresa ainda não ativada
      break;
    case 'plan_limit':       // o plano não permite mais empresas ou acabaram as notas reais do mês
      break;
    case 'invalid_request':  // corpo inválido; error.field diz qual campo
      console.log(error.field, error.message);
      break;
    default:
      throw error;
  }
}
```

| `code` | HTTP | Significado |
|---|---|---|
| `invalid_request` | 400 | Corpo ou parâmetro inválido; `field` diz qual. |
| `unauthorized` | 401 | Chave ausente, inválida ou revogada. |
| `forbidden` | 403 | A chave não pode fazer isso (ex.: chave restrita a uma empresa cadastrando empresas). |
| `not_found` | 404 | Não existe, é de outra conta, do outro modo ou de uma empresa que a chave não enxerga. |
| `conflict` | 409 | Conflito, como `external_id` já usado por outra empresa. |
| `company_not_live` | 409 | Chave `nt_live_` numa empresa ainda não ativada para emitir de verdade. |
| `company_not_ready` | 409 | Ativação sem checklist completo ou sem nota de teste autorizada. |
| `plan_limit` | 402 | O plano não permite mais empresas ou acabaram as notas reais do mês. |
| `fiscal_profile_invalid` | 422 | Dado fiscal inválido (CPF/CNPJ, retenção com tomador pessoa física, regime…). |
| `fiscal_certificate_invalid` | 422 | Certificado ilegível, de outro CNPJ ou vencido. |
| `fiscal_document_not_authorized` | 409 | A ação exige uma nota autorizada (cancelar, substituir). |
| `fiscal_authority_unavailable` | 503 | Receita, prefeitura ou SEFAZ fora do ar; a nota fica na fila e é reenviada. |
| `rate_limited` | 429 | Acima de 600 requisições por minuto por chave. |

Rejeição do órgão **não** é exceção: a nota volta com `status: "rejected"` e o motivo em `rejections`.

## Rotas que o SDK não embrulha

O SDK cobre o caminho de integração (empresas, emissão, consulta, cancelamento, webhooks, whitelabel). Para as demais
rotas da [referência](https://sendnf.com/desenvolvedores/api/) (exportações, lotes, notas agendadas, links para o
contador…), use `request`, com a mesma autenticação e os mesmos erros:

```ts
const agendadas = await sendnf.request<{ data: unknown[] }>('GET', '/v1/recurring-invoices');
```

## Tipos TypeScript

Tudo é exportado do pacote:

```ts
import type {
  Mode, DocumentStatus, FiscalDocument, DocumentFilters, NfseInput, NfceInput, NfeInput, NfeAbiInput, Taker, Line,
  Assessment, Problem, Guide, CancelResult, SubstitutionInput, SubstitutionReasonCode, NfeCorrection,
  Company, CompanyIntegratorFields, GoLiveSummary, GoLiveState,
  UsageSummary, UsageReport, UsagePeriod, UsageCounts,
  WebhookEventType, WebhookEndpoint, WebhookDelivery,
  Branding, BrandingInput, OnboardingLink, OnboardingEvent, SendNFOptions,
} from '@sendnf/sdk';
```

Os tipos e as rotas do SDK são conferidos a cada mudança contra o OpenAPI da API (`src/contract.test.ts`).

## Suporte

Dúvidas de integração: suporte@sendnf.com ou https://sendnf.com/contato/.

## Licença

MIT
