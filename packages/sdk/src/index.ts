export type Mode = "test" | "live";

/** Campo preenchido que não foi para a nota naquela forma de emissão. */
export type FieldNotSent = { field: string; label: string; reason: string };

export type DocumentStatus = "pending" | "processing" | "authorized" | "rejected" | "contingency" | "blocked" | "failed" | "cancel_requested" | "cancelled";

export type Address = {
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  /** CEP, 8 dígitos (no Brasil é obrigatório quando há endereço); no exterior, o código postal. */
  zip?: string;
  city?: string;
  uf?: string;
  ibge_city_code?: string;
  /** País do cliente (ISO alfa-2, ex.: US, PT). Vazio = Brasil. */
  country?: string;
  /** Estado, província ou região, só no exterior. */
  state?: string;
};

/** Tomador da NFS-e (o cliente). */
export type Taker = {
  /** CPF ou CNPJ, só números ou formatado. Cliente no exterior usa `nif`. */
  document?: string | null;
  nif?: string | null;
  /** Cliente no exterior sem NIF: 1 = dispensado do NIF, 2 = o país não exige. */
  no_nif_reason?: "1" | "2" | null;
  name: string;
  /** Se informado, o SendNF envia o PDF e o XML para este e-mail. */
  email?: string | null;
  /** Outros e-mails do cliente que também recebem o PDF e o XML (até 10). Só `email` vai escrito na nota; sem `email`, o primeiro desta lista toma o lugar dele. */
  cc_emails?: string[] | null;
  phone?: string | null;
  /** Inscrição municipal do tomador (só no Brasil, com CPF/CNPJ): de 1 a 15 letras ou números. */
  municipal_registration?: string | null;
  /** O cliente é órgão público? O ente (União, Estado, DF, Município) ou `none` (não é). Só com CNPJ no Brasil. */
  government_entity?: "federal" | "state" | "district" | "municipal" | "none" | null;
  /** Compra presencial e com dispensa de licitação? Só com `government_entity`. */
  government_in_person_waiver?: boolean | null;
  /** Quando o órgão público paga: depois do serviço, antes ou na hora. Só com `government_entity`. */
  government_operation_type?: "supply_then_payment" | "payment_then_supply" | "concurrent" | null;
  address?: Address | null;
};

/**
 * Intermediário do serviço: quem intermediou a prestação entre a empresa e o tomador (grupo interm da NFS-e Nacional).
 * Não pode ser a própria empresa nem o tomador. Onde a forma de emissão da empresa não o leva, a prévia avisa.
 */
export type Intermediary = {
  /** CPF ou CNPJ (obrigatório no Brasil). Intermediário no exterior usa `nif`. */
  document?: string | null;
  nif?: string | null;
  /** Intermediário no exterior sem NIF: 1 = dispensado do NIF, 2 = o país não exige. */
  no_nif_reason?: "1" | "2" | null;
  name: string;
  /** Inscrição municipal (só no Brasil): de 1 a 15 letras ou números. */
  municipal_registration?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: Address | null;
};

/** Valores em centavos (R$ 50,00 = 5000). */
export type Line = { description: string; quantity?: number; unit_amount: number; discount?: number };

type PropertyAddress = { zip: string; street: string; number: string; complement?: string | null; neighborhood?: string | null };

/** Imóvel: locação (99.03.xx) ou serviço com o local da operação no imóvel. */
export type NfseProperty = {
  ibge_city_code: string;
  units: { fiscal_registration?: string | null; cib?: string | null; address?: PropertyAddress | null }[];
  /** Locação (99.03.xx) com mais de um dono: a parte de quem emite (%) e o aluguel total em centavos. */
  co_ownership?: { percent: number; total_amount: number } | null;
};

/** Bem móvel alugado: locação de bens móveis (99.04.01), de 1 a 1.000 por nota. */
export type NfseMovableGood = {
  /** NCM do bem, 8 dígitos (ex.: 86090000 contêiner). */
  ncm: string;
  /** Descrição do bem (até 150 caracteres). */
  description: string;
  /** Quantidade desse bem (1 a 999). */
  quantity: number;
};

/** Salão-parceiro (Lei 12.592/2012): a cota de um profissional-parceiro nesta nota, só em 060101 e 060201. */
export type NfsePartnerShare = {
  /** CNPJ do profissional-parceiro. */
  cnpj: string;
  name: string;
  /** Cota do profissional, em centavos. */
  amount: number;
  /** Documento da parceria (ex.: Contrato de parceria 12/2026). */
  document_number: string;
  /** Data do documento, AAAA-MM-DD, até a competência da nota. */
  document_date: string;
};

/** Obra: códigos de construção civil. Informe só um entre work_code, cib e address. */
export type NfseConstruction = {
  fiscal_registration?: string | null;
  work_code?: string | null;
  cib?: string | null;
  address?: (PropertyAddress & { neighborhood: string }) | null;
};

/** Evento ou atividade: códigos do item 12. */
export type NfseEvent = { name: string; start_date: string; end_date: string; id?: string | null; address?: (PropertyAddress & { neighborhood: string }) | null };

/** NFS-e condominial (99.05.01): cobranças do condomínio, no lugar de items. */
export type NfseCondominium = {
  due_date: string;
  property: { ibge_city_code: string; units?: NfseProperty["units"] };
  charges: {
    type: "01" | "02" | "03" | "04" | "05" | "99";
    description?: string | null;
    amount: number;
    details?: { type: string; description?: string | null; amount: number }[];
  }[];
  discounts?: { type: "unconditional" | "conditional"; amount: number; description: string }[];
};

/**
 * Retenções na fonte feitas pelo tomador, como a empresa e o contador dela definiram. Só com tomador CNPJ.
 * Alíquotas em centésimos de % (150 = 1,5%).
 */
export type NfseRetentions = { iss?: boolean; irrf?: number | null; pis?: number | null; cofins?: number | null; csll?: number | null; inss?: number | null };

/** Só com cliente no exterior. */
export type NfseExport = { mode?: "1" | "2" | "3" | "4" | null; currency?: string | null; foreign_amount?: number | null; result_abroad?: boolean | null };

export type NfseInput = {
  company_id: string;
  /** Seu identificador (pedido, venda): aparece nos webhooks e permite buscar a nota. */
  reference?: string | null;
  metadata?: Record<string, string> | null;
  /** Reenvio de uma nota recusada: o id dela. */
  resent_from?: string | null;
  /** Só no modo Teste: "never" devolve a falha do ambiente de teste do governo em vez de simular a nota. */
  simulation?: "allow" | "never";
  taker?: Taker | null;
  intermediary?: Intermediary | null;
  /** Número do pedido do cliente (até 60): sai na nota (xPed no Sistema Nacional; "Pedido: X" onde o leiaute não tem o campo). */
  order_number?: string | null;
  /** Itens do pedido (até 99, cada um até 60), só com order_number: gItemPed/xItemPed. */
  order_items?: string[] | null;
  /** Documento de referência (até 255): contrato, chave ou número de outra nota que subsidia esta (docRef). */
  document_reference?: string | null;
  /** Informações complementares da NFS-e (até 2.000 caracteres). */
  additional_info?: string | null;
  items?: Line[];
  condominium?: NfseCondominium | null;
  property?: NfseProperty | null;
  /** Bens alugados: obrigatório na locação de bens móveis (99.04.01, E0963), proibido nos outros códigos. */
  movable_goods?: NfseMovableGood[] | null;
  /** Salão-parceiro: a cota de cada profissional-parceiro. Vai nas informações complementares; fora do Simples, também deduz da base do ISS. */
  partner_shares?: NfsePartnerShare[] | null;
  construction?: NfseConstruction | null;
  event?: NfseEvent | null;
  /** Código de tributação nacional (cTribNac, 6 dígitos). Sem ele, o padrão da empresa. */
  service_code?: string | null;
  nbs_code?: string | null;
  /** cClassTrib do IBS/CBS, definido pela empresa e pelo contador. Sem ele, o padrão da empresa. */
  class_trib_code?: string | null;
  operation_code?: string | null;
  personal_use?: boolean | null;
  /** Alíquota do ISS em centésimos de % (200 = 2%). */
  iss_rate?: number | null;
  service_city_code?: string | null;
  /** CNAE da atividade desta nota (7 dígitos, ex.: "8610101"), quando é uma atividade secundária; sem ele, o do cadastro. Vai no RPS das prefeituras. */
  cnae?: string | null;
  /** AAAA-MM-DD; padrão: hoje. */
  competence_date?: string | null;
  retentions?: NfseRetentions | null;
  export?: NfseExport | null;
};

export type PaymentMethod = "cash" | "pix" | "credit_card" | "debit_card" | "voucher" | "other";

export type NfceInput = {
  company_id: string;
  reference?: string | null;
  metadata?: Record<string, string> | null;
  resent_from?: string | null;
  /** email e cc_emails (até 10): recebem o DANFE e o XML da NFC-e. */
  customer?: { document: string; name: string; email?: string | null; cc_emails?: string[] | null } | null;
  items: (Line & { code?: string | null; unit?: string | null; ncm: string; cfop?: string; csosn?: string; origin?: number; cest?: string | null; gtin?: string | null; class_trib_code?: string | null; icms_cst?: string | null; icms_rate?: number | null; icms_base_reduction?: number | null; pis_cst?: string | null; pis_rate?: number | null; cofins_cst?: string | null; cofins_rate?: number | null })[];
  payments?: { method: PaymentMethod; amount: number }[];
};

/** Item da NF-e 55. CST, alíquotas e CFOP são os que a empresa e o contador dela definiram; o SendNF aplica e confere. */
export type NfeItem = Line & {
  code?: string | null;
  unit?: string | null;
  ncm: string;
  cfop?: string | null;
  csosn?: string;
  origin?: number | null;
  cest?: string | null;
  gtin?: string | null;
  class_trib_code?: string | null;
  chassis?: string | null;
  renavam?: string | null;
  crv?: string | null;
  icms_cst?: string | null;
  icms_rate?: number | null;
  icms_base_reduction?: number | null;
  /** Simples Nacional, CSOSN 101: percentual do crédito de ICMS do comprador (pCredSN), ex.: 1.36. */
  icms_credit_rate?: number | null;
  pis_cst?: string | null;
  pis_rate?: number | null;
  cofins_cst?: string | null;
  cofins_rate?: number | null;
  pis_cofins_base?: number | null;
  icms_dest_rate?: number | null;
  fcp_dest_rate?: number | null;
  /** DIFAL: o estado de destino reduz a base deste bem? Obrigatório no CST 20 com DIFAL. */
  icms_dest_reduction?: "none" | "used_machines_vehicles" | "used_engines_furniture_clothing" | null;
};

/** NF-e modelo 55: venda (ou entrada, devolução) para empresa ou pessoa. */
export type NfeInput = {
  company_id: string;
  reference?: string | null;
  metadata?: Record<string, string> | null;
  resent_from?: string | null;
  series?: string | null;
  direction?: "outbound" | "inbound";
  purpose?: "normal" | "return";
  /** Chaves de acesso das notas referenciadas (obrigatório na devolução). */
  references?: string[] | null;
  presence_indicator?: 1 | 2 | 3 | 5 | 9 | null;
  /** Venda para entrega futura (CFOP 5922/6922): houve pagamento antecipado? Obrigatório nesse CFOP a partir de 01/01/2027. */
  advance_payment?: boolean | null;
  nature_of_operation?: string | null;
  recipient: {
    document: string;
    name: string;
    email?: string | null;
    /** Outros e-mails do destinatário que também recebem o DANFE e o XML (até 10). Só `email` vai escrito na nota. */
    cc_emails?: string[] | null;
    state_registration?: string | null;
    state_registration_exempt?: boolean | null;
    /** O destinatário é órgão público? O ente ou `none` (não é). Só com CNPJ. */
    government_entity?: "federal" | "state" | "district" | "municipal" | "none" | null;
    /** Compra presencial e com dispensa de licitação? Só com `government_entity`. */
    government_in_person_waiver?: boolean | null;
    /** Quando o órgão público paga: depois da entrega ou já pagou antes dela. Só com `government_entity`. */
    government_operation_type?: "supply_then_payment" | "supply_already_paid" | null;
    /** Chaves (44 dígitos) das NF-e do pagamento. Obrigatórias em `supply_already_paid` e só nele. */
    government_previous_keys?: string[] | null;
    address: { zip: string; street?: string; number?: string; complement?: string; neighborhood?: string; city?: string; uf?: string; ibge_city_code?: string };
  };
  items: NfeItem[];
  freight?: number | null;
  insurance?: number | null;
  other_expenses?: number | null;
  transport?: {
    mode?: 0 | 1 | 2 | 3 | 4 | 9 | null;
    carrier?: { document: string; name: string; state_registration?: string | null; uf?: string | null } | null;
    volumes?: { quantity: number; species?: string | null; net_weight_kg?: number | null; gross_weight_kg?: number | null } | null;
    plate?: { plate: string; uf: string } | null;
  } | null;
  payments?: { method: PaymentMethod; amount: number }[];
  additional_info?: string | null;
};

/** Carta de correção da NF-e (15 a 1000 caracteres). */
export type NfeCorrectionInput = { text: string };

export type NfeCorrection = { status: "registered"; sequence: number; reason: null } | { status: "denied"; sequence: null; reason: string };

/** Endereço do imóvel ou de uma parte na NF-e ABI. */
export type NfeAbiAddress = { street: string; number?: string | null; complement?: string | null; district?: string | null; ibge_city_code: string; city: string; uf: string; zip?: string | null };

/** Transmitente (quem vende) ou adquirente (quem compra) na NF-e ABI. */
export type NfeAbiParty = {
  document: string;
  name: string;
  /** Participação em % (0 a 100): em todos ou em nenhum; a soma dá a parte do imóvel vendida (padrão 100). */
  share_percent?: number | null;
  address?: NfeAbiAddress | null;
  /** indContrib: "0" não contribuinte, "1" regime regular, "2" Simples Nacional. Nos transmitentes; na arrematação (modalidade "02"), nos adquirentes. */
  ibs_cbs_contributor?: "0" | "1" | "2" | null;
};

/** Alíquota em % (0,1% = 0.1) e valor do tributo em centavos: opcionais, e se informados têm de bater com a conta da nota. */
export type NfeAbiRate = { rate: number; amount: number };

export type NfeAbiProperty = {
  /** "1" urbano, "2" rural. */
  type: "1" | "2";
  species: string;
  /** "01" residencial novo, "02" residencial usado, "03" lote residencial, "04" não residencial. */
  framing: string;
  address: NfeAbiAddress;
  cib?: string | null;
  iptu_number?: string | null;
  incra_number?: string | null;
  rip_number?: string | null;
  total_area?: number | null;
  area_unit?: "m2" | "ha" | null;
  registry_office?: string | null;
  registration?: string | null;
};

export type NfeAbiInstallmentType =
  | "Sinal" | "Entrada" | "Mensal" | "Bimestral" | "Trimestral" | "Quadrimestral" | "Semestral" | "Anual" | "Isolada" | "Chaves/entrega" | "Saldo residual" | "Associativo";

/**
 * NF-e ABI (modelo 77, alienação de bens imóveis): venda de um imóvel. Códigos de 2 dígitos da Tabela de Códigos da NT
 * 2026.001. Só para contas liberadas; as demais recebem 404.
 */
export type NfeAbiInput = {
  company_id: string;
  reference?: string | null;
  metadata?: Record<string, string> | null;
  series?: string | null;
  modality: { operation: string; nature: string; detail?: string | null };
  sellers: NfeAbiParty[];
  /** Com e-mail, o DANFE-ABI (PDF) e o XML autorizado seguem para o adquirente. */
  buyers: (NfeAbiParty & { email?: string | null })[];
  /** Quem emite: "seller" (padrão); na arrematação, "buyer" (padrão) ou "auctioneer". A empresa tem de estar entre as partes do lado dela. */
  issuer_role?: "seller" | "buyer" | "auctioneer" | null;
  property: NfeAbiProperty & {
    /** Quanto do imóvel está sendo vendido, em %. Padrão 100. */
    transferred_percent?: number | null;
    /** Vem de incorporação, loteamento ou desmembramento? Obrigatório na modalidade "01"; com true, informe development. */
    from_development?: boolean | null;
  };
  /**
   * Venda de incorporação ou loteamento (LC 214/2025, art. 262): a nota sai sem imposto (CST "820", class_trib "820005") e o IBS e
   * a CBS vão em cada parcela paga (POST /v1/documents/{id}/installments).
   */
  development?: {
    kind: "incorporation" | "subdivision";
    /** Optou pelo regime especial de alíquota fixa? Com true a nota para. */
    special_regime: boolean;
    cnpj?: string | null;
    /** Na incorporação, o CNO ou o CIB da obra é obrigatório. */
    cno?: string | null;
    cib?: string | null;
    /** Parcelas previstas: obrigatório na incorporação, não vai no loteamento. */
    installments?: { type: NfeAbiInstallmentType; count: number; description?: string | null }[] | null;
  } | null;
  /** Valor total da operação em centavos. */
  total: number;
  instrument: { type: string; date: string; other?: string | null };
  /** Redutor de ajuste do imóvel (LC 214/2025, art. 257), em centavos. Obrigatório na venda tributada: { initial: 0 } = não há. */
  adjustment_reducer?: { initial?: number | null; itbi?: number | null; laudemio?: number | null; contributions?: number | null } | null;
  /** Redutor social (LC 214/2025, art. 259), em centavos: só residencial novo ou lote residencial, uma vez por imóvel. */
  social_reducer?: number | null;
  /** Torna da permuta de imóveis (naturezas "13" e "14"). */
  exchange?: { amount: number; properties: NfeAbiProperty[] } | null;
  /** Corretagem contratada por quem vende. Lista vazia = não houve. */
  brokers?: { document: string; name: string; amount: number }[] | null;
  /** Classificação do IBS/CBS (venda de imóvel: CST "200", class_trib "200046"). Base e valores são opcionais e têm de bater. */
  tax: { cst: string; class_trib: string; base?: number | null; ibs_uf?: NfeAbiRate | null; ibs_mun?: NfeAbiRate | null; cbs?: NfeAbiRate | null };
  payments?: { method: string; description?: string | null; amount: number }[];
  additional_info?: string | null;
};

export type DocumentKind = "nfse" | "nfce" | "nfe" | "nfeabi";

export type SubstitutionReasonCode = "01" | "02" | "03" | "04" | "05" | "99";

/** Same body as nfse.create without company_id (it comes from the original), plus the reason. */
export type SubstitutionInput = Omit<NfseInput, "company_id"> & { reason: string; reason_code?: SubstitutionReasonCode };

export type CancelResult = {
  status: "cancelled" | "denied" | "analysis_requested";
  reason: string | null;
  /** NFS-e Nacional past the city's deadline (E0822): cancel again with fiscal_analysis: true to ask the city. */
  deadline_expired?: boolean;
  analysis_available?: boolean;
  document: FiscalDocument;
};

/** Passo a passo de como conseguir um dado que falta (certificado, inscrição municipal, CSC...). */
export type Guide = Record<string, unknown> & { key: string; title: string; summary: string; steps: string[]; who_has: string; links: { label: string; url: string }[] };

export type Problem = { code: string; message: string; field: string | null; blocking: boolean; guide: Guide | null };

/**
 * De onde veio um valor da conferência: `informado` (no pedido), `configuracao` (configuração salva da empresa), `lei`
 * (fórmula da lei; `basis` cita a norma) ou `sugestao` (escolha do motor; `reference` é a fonte e `date` a data, AAAA-MM-DD).
 */
export type ValueOrigin = { source: "informado" | "configuracao" | "lei" | "sugestao"; basis?: string; reference?: string; date?: string };

/** Conferência antes do envio (preview) e a que acompanha a nota emitida. */
export type Assessment = {
  ok: boolean;
  /** NFS-e: Sistema Nacional ou sistema da prefeitura. NFC-e e NF-e: null (vão à SEFAZ). */
  route: { system: "nacional" | "municipal"; provider: string | null; reason: string } | null;
  /** Até onde a nota foi validada: esquema oficial, prefeitura ou só as regras locais. */
  validated: "schema" | "municipal" | "local" | null;
  problems: Problem[];
  warnings: Problem[];
  totals: { gross: number; discount: number; total: number };
  /** Valores dos tributos com os dados que a empresa informou (centavos), conferidos pela lei e pelas tabelas oficiais. */
  taxes: Record<string, unknown>;
  /** Origem de cada valor; chave = caminho do campo nesta resposta (`totals.total`, `taxes.iss_rate_bp`...). Só metadado. */
  origins: Record<string, ValueOrigin>;
  xml: string | null;
};

export type DocumentItem = { description: string; quantity: number; amount: number; discount: number; code?: string | null; ncm?: string; cfop?: string; csosn?: string };

export type FiscalDocument = {
  id: string;
  object: DocumentKind;
  mode: Mode;
  company_id: string;
  status: DocumentStatus;
  reference: string | null;
  metadata: Record<string, string>;
  series: string | null;
  number: number | null;
  nfse_number: string | null;
  access_key: string | null;
  protocol: string | null;
  verification_code: string | null;
  route: "nacional" | "municipal" | null;
  /** Nota condominial validada, aguardando o governo liberar: sem número e sem PDF. */
  awaiting_government?: boolean;
  /** Modo Teste: nota SIMULADA porque o ambiente de teste do governo não atende a empresa ou a cidade. */
  simulation: boolean;
  simulation_notice: string | null;
  simulation_policy: "allow" | "never";
  failure_code: string | null;
  contingency: boolean;
  /** Centavos. */
  total: number;
  currency: "BRL";
  taker: { document: string | null; name: string; email: string | null; /** Outros e-mails que receberam o PDF e o XML, quando houver. */ cc_emails?: string[]; /** Telefone do cliente da nota, quando informado na emissão. */ phone?: string | null } | null;
  items: DocumentItem[];
  /** Só NF-e 55. */
  nfe?: {
    nature_of_operation: string;
    recipient: Record<string, unknown> & { document: string; name: string };
    freight: number;
    insurance: number;
    other_expenses: number;
    transport: Record<string, unknown> | null;
    additional_info: string | null;
  } | null;
  /** Só NFS-e. */
  service: { service_code: string | null; nbs_code: string | null; class_trib_code: string | null; iss_rate: number | null; service_city_code?: string | null; iss_withheld?: boolean } | null;
  competence_date: string;
  blocked_reason: string | null;
  cancel_denied_reason: string | null;
  rejections: { code: string; message: string }[];
  /** Nota recusada: de quem é o problema (`fix_data`, `ours`, `authority`), em palavras simples, e o que fazer. */
  rejection: {
    category: "fix_data" | "ours" | "authority";
    title: string;
    explanation: string;
    action: { label: string; href: string | null } | null;
    auto_resend: boolean;
    details: { code: string; message: string }[];
  } | null;
  cancellation_reason: string | null;
  /** Se a nota pode ser cancelada agora (NFC-e: 30 minutos depois da autorização) e o que saber antes. */
  cancellation: {
    allowed: boolean;
    deadline: string | null;
    blocked_reason: string | null;
    notice: string;
    substitution_allowed: boolean;
    substitution_blocked_reason: string | null;
    analysis_pending_since?: string | null;
    analysis_denied_at?: string | null;
    analysis_denied_message?: string | null;
  };
  /** Substituição: a nota que esta substitui e a que substituiu esta. */
  substitutes_id: string | null;
  substituted_by_id: string | null;
  /** Reenvio de nota recusada: a recusada. */
  resent_from_id: string | null;
  substitution_reason: string | null;
  /** Tentativas feitas, o máximo antes de a nota ficar `failed` e quando sai a próxima (enquanto pending). */
  attempts: number;
  max_attempts: number;
  next_attempt_at: string | null;
  /** Por que a última tentativa não chegou ao órgão (não respondeu, ou o gateway caiu). */
  last_error: { message: string; at: string | null } | null;
  /**
   * Só no detalhe da nota (`documents.get`) e no cancelamento: o que foi preenchido e não foi para a nota naquela forma de
   * emissão (`field`: o campo do pedido; `label`: o campo em palavras simples; `reason`: o porquê). Vazio quando a nota saiu completa.
   */
  fields_not_sent?: FieldNotSent[];
  /**
   * `pdf` e `xml` pedem a chave de API. `pdf_public` e `xml_public` são links assinados que abrem no navegador sem
   * login (valem até `public_expires_at`): são os que se entregam a uma pessoa.
   */
  urls: {
    pdf: string | null;
    xml: string | null;
    cancellation_xml: string | null;
    public_query: string | null;
    pdf_public?: string | null;
    xml_public?: string | null;
    public_expires_at?: string | null;
  };
  delivered_at?: string | null;
  authorized_at: string | null;
  cancelled_at: string | null;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
  assessment?: Assessment | null;
};

/** Company fields an integrator (platform) uses to link the company to its own system. */
export type CompanyIntegratorFields = {
  /** Id of the company in your system (unique per account, up to 100 characters); null clears it. */
  external_id?: string | null;
  /** Small free-form JSON (up to 4 KB and 50 keys); null clears it. */
  metadata?: Record<string, unknown> | null;
};

export type Company = Record<string, unknown> & { id: string; cnpj: string; legal_name: string; external_id: string | null; metadata: Record<string, unknown> | null };

export type UsageCounts = {
  total: number;
  by_kind: { nfse: number; nfce: number };
  by_status: Record<string, number>;
  by_environment: { production: number; homologation: number };
};

/** GET /v1/usage?group_by=company. Amounts in centavos. */
export type UsageReport = {
  object: "usage_report";
  group_by: "company";
  plan: Record<string, unknown> & { key: string; name: string };
  period: { from: string; to: string };
  documents: { used: number; included: number; overage: number };
  companies: { used: number; active: number; limit: number | null };
  estimated_amount: number;
  data: {
    company_id: string;
    external_id: string | null;
    cnpj: string;
    name: string;
    deleted: boolean;
    /** CNPJ ativo: at least one real note authorized in the period. */
    active: boolean;
    authorized: number;
    documents: UsageCounts;
    estimated_amount: number;
  }[];
};

/** GET /v1/usage: uso do mês corrente. Valores em centavos. */
export type UsageSummary = {
  plan: { key: string; name: string };
  period: { from: string; to: string };
  documents: { used: number; included: number; overage: number; nfce: Record<string, unknown> | null };
  companies: { used: number; active: number; limit: number | null };
  estimated_amount: number;
  free_until: string | null;
  paid: boolean;
  trial_until: string | null;
  paid_companies: number | null;
};

/** from/to: AAAA-MM-DD or AAAA-MM (Brasília; `to` exclusive). Without them, the current month. */
export type UsagePeriod = { from?: string; to?: string };
/** White label of the account (GET/PATCH /v1/branding). */
export type Branding = {
  object: "branding";
  enabled: boolean;
  brand_name: string | null;
  logo_url: string | null;
  logo_uploaded: boolean;
  primary_color: string;
  support_email: string | null;
  reply_to: string | null;
  powered_by: boolean;
  allowed_origins: string[];
  sending_domain: {
    domain: string;
    status: "not_started" | "pending" | "verified" | "failed" | "temporary_failure";
    from: string;
    records: { purpose: string; type: string; name: string; value: string; priority: number | null; ttl: string | null; status: string | null }[];
    checked_at: string | null;
    verified_at: string | null;
  } | null;
};

export type BrandingInput = {
  enabled?: boolean;
  brand_name?: string | null;
  logo_url?: string | null;
  /** PNG or JPEG in base64, up to 150 KB; null removes the uploaded logo. */
  logo_base64?: string | null;
  primary_color?: string | null;
  support_email?: string | null;
  reply_to?: string | null;
  powered_by?: boolean;
  /** Origins allowed to embed the onboarding page in an iframe (e.g. https://app.suaempresa.com.br). */
  allowed_origins?: string[];
};

/** Where a company stands on the way to real notes (GET /v1/go-live). */
export type GoLiveState = "live" | "ready" | "platform_disabled" | "plan_limit" | "needs_test" | "needs_setup";

export type GoLiveSummary = {
  platform_enabled: boolean;
  platform_message: string | null;
  plan: { key: string; name: string; allowed: boolean; used: number; included: number; paid: boolean; checkout_url: string | null };
  companies: {
    id: string;
    name: string;
    cnpj: string;
    nfse_ready: boolean;
    /** Resposta do governo às notas reais: provada (autorizou), recusada (com o motivo) ou ainda sem prova. */
    government_proof: "provada" | "recusada" | "sem_prova";
    government_refusal: { code: string; message: string; at: string; title: string; category: string } | null;
    certificate_ok: boolean;
    certificate_tried?: boolean;
    /** Certificado do procurador (escritório contábil): a nota de teste é dispensada. */
    via_proxy: boolean;
    message: string | null;
    /** A test note (homologação) was authorized. */
    test_passed: boolean;
    last_test_at: string | null;
    /** When an admin enabled real notes for this company in the panel; null = live keys answer company_not_live. */
    live_enabled_at: string | null;
    live_enabled_by: string | null;
    production: { ready: boolean; missing: ("nfse_not_ready" | "no_test_note")[] };
    state: GoLiveState;
  }[];
};

export type WebhookEventType =
  | "document.created"
  | "document.authorized"
  | "document.rejected"
  | "document.blocked"
  | "document.failed"
  | "document.contingency"
  | "document.cancelled"
  | "document.cancel_denied"
  | "document.interrupted"
  | "certificate.expiring"
  | "certificate.expired";

export type WebhookEndpoint = { id: string; url: string; mode: Mode; events: (WebhookEventType | "*")[]; enabled: boolean; created_at: string };

export type WebhookDelivery = {
  id: string;
  event_id: string;
  type: WebhookEventType;
  status: string;
  attempts: number;
  response_status: number | null;
  last_error: string | null;
  created_at: string;
  delivered_at: string | null;
};

export type OnboardingLink = { id: string; object: "onboarding_link"; company_id: string; url: string; token: string; expires_at: string; return_url: string | null };

/** Messages the hosted onboarding page posts to the window that embeds it. */
export type OnboardingEvent =
  | { type: "sendnf:ready"; company_id: string; ready: boolean; missing: string[] }
  | { type: "sendnf:completed"; company_id: string; ready: boolean; missing: string[] }
  | { type: "sendnf:closed"; company_id: string; ready: boolean }
  | { type: "sendnf:resize"; company_id: string; height: number };

const ONBOARDING_EVENTS = new Set(["sendnf:ready", "sendnf:completed", "sendnf:closed", "sendnf:resize"]);

/**
 * The onboarding event inside a window "message" event, or null. Always pass the origin of the onboarding
 * URL (new URL(link.url).origin): messages from any other origin are ignored.
 */
export function onboardingEvent(message: { origin: string; data: unknown }, expectedOrigin: string): OnboardingEvent | null {
  if (message.origin !== expectedOrigin) return null;
  const data = message.data as { type?: unknown; company_id?: unknown } | null;
  if (!data || typeof data !== "object" || typeof data.type !== "string" || !ONBOARDING_EVENTS.has(data.type) || typeof data.company_id !== "string") return null;
  return data as OnboardingEvent;
}

export class SendNFError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly field: string | null,
  ) {
    super(message);
    this.name = "SendNFError";
  }
}

export type SendNFOptions = { apiKey: string; baseUrl?: string; fetch?: typeof fetch; timeoutMs?: number };

export type Query = Record<string, string | number | boolean | undefined | null>;

export type RequestOptions = { idempotencyKey?: string; query?: Query };

/** Filtros de documents.list. Datas AAAA-MM-DD. */
export type DocumentFilters = {
  company_id?: string;
  company_external_id?: string;
  status?: DocumentStatus | "pending_approval";
  kind?: DocumentKind;
  reference?: string;
  created_from?: string;
  created_to?: string;
  limit?: number;
  offset?: number;
};

export type IssueOptions = { idempotencyKey?: string; waitSeconds?: number };

export class SendNF {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: SendNFOptions) {
    if (!options.apiKey?.startsWith("nt_")) throw new Error("Chave de API do SendNF inválida (começa com nt_test_ ou nt_live_).");
    this.baseUrl = (options.baseUrl ?? "https://api.sendnf.com").replace(/\/$/, "");
    this.fetchImpl = options.fetch ?? fetch;
  }

  get mode(): Mode {
    return this.options.apiKey.startsWith("nt_live_") ? "live" : "test";
  }

  /**
   * Chamada a qualquer rota da API (as que o SDK ainda não embrulha: exportações, lotes, notas agendadas...).
   * Ex.: `sendnf.request("GET", "/v1/recurring-invoices")`. Erros viram SendNFError como nos demais métodos.
   */
  async request<T = unknown>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    const query = Object.entries(options.query ?? {}).filter(([, value]) => value !== undefined && value !== null);
    const url = `${this.baseUrl}${path}${query.length ? `?${new URLSearchParams(query.map(([key, value]) => [key, String(value)]))}` : ""}`;
    const response = await this.fetchImpl(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.options.apiKey}`,
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.options.timeoutMs ?? 40_000),
    });
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    const json = text ? (JSON.parse(text) as unknown) : null;
    if (!response.ok) {
      const error = (json as { error?: { code?: string; message?: string; field?: string | null } } | null)?.error;
      throw new SendNFError(response.status, error?.code ?? "http_error", error?.message ?? `HTTP ${response.status}`, error?.field ?? null);
    }
    return json as T;
  }

  private async binary(path: string): Promise<ArrayBuffer> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, { headers: { Authorization: `Bearer ${this.options.apiKey}` } });
    if (!response.ok) {
      const json = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
      throw new SendNFError(response.status, json?.error?.code ?? "http_error", json?.error?.message ?? `HTTP ${response.status}`, null);
    }
    return response.arrayBuffer();
  }

  readonly nfse = {
    preview: (input: NfseInput) => this.request<Assessment>("POST", "/v1/nfse/preview", input),
    create: (input: NfseInput, options: IssueOptions = {}) =>
      this.request<FiscalDocument>("POST", "/v1/nfse", input, { idempotencyKey: options.idempotencyKey, query: { wait: options.waitSeconds } }),
  };

  readonly nfce = {
    preview: (input: NfceInput) => this.request<Assessment>("POST", "/v1/nfce/preview", input),
    create: (input: NfceInput, options: IssueOptions = {}) =>
      this.request<FiscalDocument>("POST", "/v1/nfce", input, { idempotencyKey: options.idempotencyKey, query: { wait: options.waitSeconds } }),
  };

  /** NF-e modelo 55 (venda de mercadoria para empresa ou pessoa, entrada, devolução). */
  readonly nfe = {
    preview: (input: NfeInput) => this.request<Assessment>("POST", "/v1/nfe/preview", input),
    create: (input: NfeInput, options: IssueOptions = {}) =>
      this.request<FiscalDocument>("POST", "/v1/nfe", input, { idempotencyKey: options.idempotencyKey, query: { wait: options.waitSeconds } }),
    /** Carta de correção (CC-e) de uma NF-e autorizada. Não vale para valor, destinatário, data nem quantidade. */
    correct: (id: string, input: NfeCorrectionInput) => this.request<NfeCorrection>("POST", `/v1/documents/${encodeURIComponent(id)}/correction`, input),
  };

  /** NF-e ABI (modelo 77): venda de imóvel. Só contas liberadas (as demais recebem 404). */
  readonly nfeabi = {
    preview: (input: NfeAbiInput) => this.request<Assessment>("POST", "/v1/nfeabi/preview", input),
    create: (input: NfeAbiInput, options: IssueOptions = {}) =>
      this.request<FiscalDocument>("POST", "/v1/nfeabi", input, { idempotencyKey: options.idempotencyKey, query: { wait: options.waitSeconds } }),
  };

  readonly documents = {
    get: (id: string) => this.request<FiscalDocument>("GET", `/v1/documents/${encodeURIComponent(id)}`),
    list: (filters: DocumentFilters = {}) =>
      this.request<{ data: FiscalDocument[]; total: number; limit: number; offset: number }>("GET", "/v1/documents", undefined, { query: filters }),
    cancel: (id: string, input: { reason: string; reason_code?: 1 | 2 | 9; fiscal_analysis?: boolean }) =>
      this.request<CancelResult>("POST", `/v1/documents/${encodeURIComponent(id)}/cancel`, input),
    /** Whether the NFS-e can be corrected by substitution and its body prefilled from the original. */
    substitution: (id: string) =>
      this.request<{ allowed: boolean; reason: string | null; system: "nacional" | "municipal" | "sefaz"; how_it_works: string | null; reasons: { code: SubstitutionReasonCode; label: string }[]; draft: Omit<NfseInput, "company_id"> | null }>(
        "GET",
        `/v1/documents/${encodeURIComponent(id)}/substitution`,
      ),
    /** "Cancelar parcialmente" / corrigir valor ou dados: issues the replacement; the original is cancelled when it is authorized. */
    substitute: (id: string, input: SubstitutionInput, options: IssueOptions = {}) =>
      this.request<FiscalDocument & { original: FiscalDocument }>("POST", `/v1/documents/${encodeURIComponent(id)}/substitute`, input, { idempotencyKey: options.idempotencyKey, query: { wait: options.waitSeconds } }),
    cancellationXml: async (id: string) => new TextDecoder().decode(await this.binary(`/v1/documents/${encodeURIComponent(id)}/cancellation.xml`)),
    /** Sends a pending, blocked or failed note now and waits up to ~25 s; a note already settled comes back as it is. */
    retry: (id: string) => this.request<{ queued: boolean; document: FiscalDocument }>("POST", `/v1/documents/${encodeURIComponent(id)}/retry`),
    /** Timeline of the note (created, sent, authorized, rejected, cancelled…). */
    events: (id: string) =>
      this.request<{ data: { id: string; type: string; data: Record<string, unknown>; created_at: string }[] }>("GET", `/v1/documents/${encodeURIComponent(id)}/events`),
    pdf: (id: string) => this.binary(`/v1/documents/${encodeURIComponent(id)}/pdf`),
    xml: async (id: string) => new TextDecoder().decode(await this.binary(`/v1/documents/${encodeURIComponent(id)}/xml`)),
  };

  readonly companies = {
    /** With a key restricted to one company, only that company comes back. */
    /** include: "readiness" traz o checklist de cada empresa junto. */
    list: (filters: { external_id?: string; include?: "readiness" } = {}) => this.request<{ data: Company[] }>("GET", "/v1/companies", undefined, { query: filters }),
    get: (id: string) => this.request<Company>("GET", `/v1/companies/${encodeURIComponent(id)}`),
    /** What is still missing to issue NFS-e and NFC-e, with guides. */
    readiness: (id: string) => this.request<Record<string, unknown>>("GET", `/v1/companies/${encodeURIComponent(id)}/readiness`),
    /** Clients (tomadores) of the company's notes, most recent first: by the start of the CPF/CNPJ or part of the name. */
    takers: (id: string, filters: { q?: string; limit?: number } = {}) =>
      this.request<{ data: { document: string | null; name: string; email: string | null; /** Todos os e-mails já usados com o cliente, o mais recente primeiro (até 20). */ emails: string[]; /** As cópias da última nota. */ cc_emails: string[]; address: Record<string, string | null> | null; last_used_at: string; notes: number; /** Está no cadastro de clientes da empresa. */ saved: boolean; /** O cliente retém o ISS, conforme o cadastro; null = não definido. */ iss_withheld: boolean | null; /** Por serviço, se o ISS foi retido na última NFS-e autorizada para ele (até 20). */ services: { service_code: string; iss_withheld: boolean }[] }[] }>("GET", `/v1/companies/${encodeURIComponent(id)}/takers`, undefined, { query: filters }),
    /** Saves clients before their first note (up to 50): the CNPJ alone is enough, a CPF needs the name. One result per item. */
    saveTakers: (id: string, input: { takers: { document: string; name?: string | null; email?: string | null; cc_emails?: string[] | null; address?: Record<string, unknown> | null; /** O cliente retém o ISS? Só CNPJ; null limpa. */ iss_withheld?: boolean | null }[] }) =>
      this.request<{ saved: number; failed: number; results: { index: number; document: string | null; status: "saved" | "error"; name?: string; error?: { code: string; message: string; field: string | null } }[] }>("POST", `/v1/companies/${encodeURIComponent(id)}/takers`, input),
    /** Removes a client from the company's list. Notes already issued do not change. */
    deleteTaker: (id: string, document: string) => this.request<void>("DELETE", `/v1/companies/${encodeURIComponent(id)}/takers/${encodeURIComponent(document)}`),
    /** Creates (no id) or completes (with id) a company from the XML of a note it already issued. */
    importInvoice: (input: string | { xml: string } | { xml_base64: string }, id?: string) =>
      this.request<Record<string, unknown> & { created: boolean; applied: string[]; company: Company }>(
        "POST",
        id ? `/v1/companies/${encodeURIComponent(id)}/import-invoice` : "/v1/companies/import-invoice",
        typeof input === "string" ? { xml: input } : input,
      ),
    /** The company by its id in your system (external_id). */
    getByExternalId: (externalId: string) => this.request<Company>("GET", `/v1/companies/by-external-id/${encodeURIComponent(externalId)}`),
    create: (input: Record<string, unknown> & CompanyIntegratorFields & { cnpj: string }) => this.request<Company>("POST", "/v1/companies", input),
    update: (id: string, input: Record<string, unknown> & CompanyIntegratorFields) => this.request<Company>("PATCH", `/v1/companies/${encodeURIComponent(id)}`, input),
    lookup: (cnpj: string) => this.request<Record<string, unknown>>("GET", `/v1/lookup/cnpj/${encodeURIComponent(cnpj)}`),
    uploadCertificate: (id: string, input: { pfx_base64: string; password: string }) =>
      this.request<{ subject: string; cnpj: string | null; not_before: string; not_after: string }>("PUT", `/v1/companies/${encodeURIComponent(id)}/certificate`, input),
    /** Short-lived link to the hosted onboarding page of this company (24 h by default, 7 days at most). */
    createOnboardingLink: (id: string, input: { expires_in?: number; return_url?: string } = {}) =>
      this.request<OnboardingLink>("POST", `/v1/companies/${encodeURIComponent(id)}/onboarding-links`, input),
  };

  /**
   * Real notes ("emitir de verdade"): per company, whether the test note passed, what is missing and whether
   * it is already enabled. Enabling is confirmed by an admin in the panel (Produção).
   */
  readonly goLive = {
    status: () => this.request<GoLiveSummary>("GET", "/v1/go-live"),
  };

  /** Webhook endpoints of the key's mode (account-wide keys only). */
  readonly webhooks = {
    list: () => this.request<{ data: WebhookEndpoint[] }>("GET", "/v1/webhooks"),
    /** The signing secret comes back only here. */
    create: (input: { url: string; events?: (WebhookEventType | "*")[] }) => this.request<Omit<WebhookEndpoint, "enabled" | "created_at"> & { secret: string }>("POST", "/v1/webhooks", input),
    remove: (id: string) => this.request<void>("DELETE", `/v1/webhooks/${encodeURIComponent(id)}`),
    deliveries: (id: string) => this.request<{ data: WebhookDelivery[] }>("GET", `/v1/webhooks/${encodeURIComponent(id)}/deliveries`),
    redeliver: (deliveryId: string) => this.request<{ queued: boolean }>("POST", `/v1/webhooks/deliveries/${encodeURIComponent(deliveryId)}/redeliver`),
    /** Sends a test document.authorized to every endpoint of the mode. */
    test: () => this.request<{ queued: number }>("POST", "/v1/webhooks/test"),
  };

  /** Account, mode of the key and, for a key restricted to one company, its company_id. */
  me() {
    return this.request<Record<string, unknown> & { account_id: string; mode: Mode; role: string; company_id: string | null }>("GET", "/v1/me");
  }

  /** White label: brand, sending domain and embed origins of the account. */
  readonly branding = {
    get: () => this.request<Branding>("GET", "/v1/branding"),
    update: (input: BrandingInput) => this.request<Branding>("PATCH", "/v1/branding", input),
    /** Registers the sending domain and returns the DNS records to publish. */
    setupDomain: (domain: string) => this.request<Branding>("POST", "/v1/branding/domain", { domain }),
    verifyDomain: () => this.request<Branding>("POST", "/v1/branding/domain/verify"),
    removeDomain: () => this.request<Branding>("DELETE", "/v1/branding/domain"),
  };

  readonly usage = {
    /** Plan usage of the current month (scoped to the key's company when the key is restricted). */
    current: () =>
      this.request<UsageSummary>("GET", "/v1/usage"),
    /** Per company: notes by kind/status/environment, active CNPJ and each company's share of the estimate. */
    byCompany: (period: UsagePeriod = {}) => this.request<UsageReport>("GET", "/v1/usage", undefined, { query: { group_by: "company", ...period } }),
    /** The same report as CSV text. */
    csv: async (period: UsagePeriod = {}) => {
      const query = Object.entries(period).filter((entry): entry is [string, string] => Boolean(entry[1]));
      return new TextDecoder().decode(await this.binary(`/v1/usage.csv${query.length ? `?${new URLSearchParams(query)}` : ""}`));
    },
  };

  readonly serviceCodes = {
    search: (q: string, options: { limit?: number } = {}) =>
      this.request<{ data: { code: string; item: string; description: string; nbs: { code: string; description: string | null }[]; score: number }[]; source: string }>("GET", "/v1/service-codes", undefined, { query: { q, limit: options.limit } }),
  };
}

export async function verifyWebhook(input: { secret: string; id: string; timestamp: string; signature: string; body: string; toleranceSeconds?: number }): Promise<boolean> {
  const age = Math.abs(Date.now() / 1000 - Number(input.timestamp));
  if (!Number.isFinite(age) || age > (input.toleranceSeconds ?? 300)) return false;
  const keyBytes = Uint8Array.from(atob(input.secret.replace(/^whsec_/, "")), (char) => char.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${input.id}.${input.timestamp}.${input.body}`)));
  const expected = `v1,${btoa(String.fromCharCode(...mac))}`;
  return input.signature.split(" ").some((candidate) => candidate.length === expected.length && timingSafeEqual(candidate, expected));
}

function timingSafeEqual(left: string, right: string): boolean {
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return diff === 0;
}
