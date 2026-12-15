# @sendnf/mcp

Servidor MCP (Model Context Protocol) do [SendNF](https://sendnf.com) para rodar com `npx`: conecte o Claude Desktop, o
Claude Code, o Cursor ou outro agente de IA e emita **nota fiscal eletrônica** (NFS-e, NFC-e e NF-e) conversando em
português. A IA consulta o CNPJ, acha o código de serviço, confere a nota antes de enviar (pré-emissão) e só emite quando
você confirma.

- Página do MCP: https://sendnf.com/mcp/
- Documentação da API: https://sendnf.com/desenvolvedores/
- SDK para o seu código: [`@sendnf/sdk`](https://www.npmjs.com/package/@sendnf/sdk)

O pacote é uma ponte stdio para o servidor MCP do SendNF (`https://api.sendnf.com/mcp`): as ferramentas, as instruções e
as regras são as do servidor, sempre atualizadas, e a chave de API fica na sua máquina. Sem dependências; precisa do
Node 20 ou mais novo.

> **Quem define o imposto é a empresa e o contador dela.** O SendNF aplica o que a empresa informou, confere com a lei e
> as tabelas oficiais e barra a nota fora da regra, com o motivo, antes de ir ao governo.

## Chave de API

Crie a chave no painel do SendNF (app.sendnf.com › Desenvolvedores):

| Chave | Ambiente | Para quê |
|---|---|---|
| `nt_test_…` | Homologação | Notas sem valor fiscal, no ambiente de teste do governo. Comece por aqui. |
| `nt_live_…` | Produção | Notas de verdade. A empresa só emite depois de ativada no painel. |

Uma chave restrita a uma empresa só enxerga e emite por essa empresa. Os exemplos abaixo usam `nt_test_…`: troque pela
sua chave.

## Claude Desktop

Em Configurações › Desenvolvedor › Editar configuração (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "sendnf": {
      "command": "npx",
      "args": ["-y", "@sendnf/mcp"],
      "env": { "SENDNF_API_KEY": "nt_test_..." }
    }
  }
}
```

Reinicie o Claude Desktop. As ferramentas do SendNF aparecem no menu de ferramentas da conversa.

## Claude Code

```bash
claude mcp add sendnf --env SENDNF_API_KEY=nt_test_... -- npx -y @sendnf/mcp
```

Ou, sem instalar nada, direto no servidor remoto por HTTP:

```bash
claude mcp add --transport http sendnf https://api.sendnf.com/mcp --header "Authorization: Bearer nt_test_..."
```

## Cursor

Em `~/.cursor/mcp.json` (ou `.cursor/mcp.json` no projeto):

```json
{
  "mcpServers": {
    "sendnf": {
      "command": "npx",
      "args": ["-y", "@sendnf/mcp"],
      "env": { "SENDNF_API_KEY": "nt_test_..." }
    }
  }
}
```

## Outros clientes

Qualquer cliente MCP que rode um comando por stdio funciona com `npx -y @sendnf/mcp` e a variável `SENDNF_API_KEY`.
Clientes que falam Streamable HTTP podem usar o servidor remoto direto: `https://api.sendnf.com/mcp`, com o header
`Authorization: Bearer <chave>`.

| Variável | Padrão | Para quê |
|---|---|---|
| `SENDNF_API_KEY` | obrigatória | Chave de API (`nt_test_…` ou `nt_live_…`). |
| `SENDNF_MCP_URL` | `https://api.sendnf.com/mcp` | Outro endereço do servidor MCP. |

## O que dá para pedir

- "Cadastre a empresa do CNPJ 11.222.333/0001-81 e me diga o que falta para emitir."
- "Qual é o código de serviço de consultoria em tecnologia?"
- "Confira uma NFS-e de R$ 500,00 de consultoria para Maria Silva, CPF 529.982.247-25, sem enviar."
- "Emita essa nota." (a IA pede confirmação antes de emitir, cancelar ou corrigir)
- "Liste as notas recusadas desta semana e explique o motivo."

As ferramentas cobrem empresas e certificado, códigos de serviço, pré-emissão e emissão de NFS-e, NFC-e e NF-e,
consulta, PDF e XML (links que abrem sem login), cancelamento, substituição, carta de correção, notas agendadas e a
aprovação humana. Ela vem **ligada por padrão** em toda chave e conexão nova: emitir, cancelar e corrigir viram um
rascunho com prévia, e a nota só sai quando uma pessoa aprova (no painel, pelo link do aprovador ou com uma chave de
aprovador). Para desligar, um administrador troca a chave para "Desligada" em Desenvolvedores ou desliga a empresa em
Aprovações; a mudança fica registrada. Dados fictícios nos exemplos.

## Problemas comuns

- **"Chave de API do SendNF recusada (401)"**: a chave está errada, foi revogada ou falta o prefixo `nt_`.
- **Nada aparece no cliente**: confira se o Node 20+ está no PATH do aplicativo (`npx --version` no terminal) e veja o
  log do servidor MCP no cliente; o `sendnf-mcp` escreve os erros no stderr.
- **`company_not_live`**: com chave `nt_live_`, a empresa precisa ser ativada no painel (Produção) antes da primeira
  nota real.

## Suporte

suporte@sendnf.com ou https://sendnf.com/contato/.

## Licença

MIT
