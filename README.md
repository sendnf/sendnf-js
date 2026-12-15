# SendNF para JavaScript e TypeScript

Pacotes oficiais da API do [SendNF](https://sendnf.com) para emitir **nota fiscal eletrônica** (NFS-e, NFC-e e NF-e)
pelo seu ERP, PDV ou sistema, e para emitir pela IA com MCP.

| Pacote | Para quê | Documentação |
|---|---|---|
| [`@sendnf/sdk`](https://www.npmjs.com/package/@sendnf/sdk) | SDK para o seu código (Node 20+, Bun, Deno, navegador; ESM e CommonJS, com tipos) | [packages/sdk](packages/sdk#readme) |
| [`@sendnf/mcp`](https://www.npmjs.com/package/@sendnf/mcp) | Servidor MCP por `npx` para Claude Desktop, Claude Code, Cursor e outros agentes | [packages/mcp](packages/mcp#readme) |

```bash
npm install @sendnf/sdk
```

- Documentação da API: https://sendnf.com/desenvolvedores/
- Referência rota por rota (OpenAPI): https://sendnf.com/desenvolvedores/api/
- Outras linguagens: [Python](https://github.com/sendnf/sendnf-python) e [PHP](https://github.com/sendnf/sendnf-php)

> **Quem define o imposto é a empresa e o contador dela.** O SendNF aplica o que a empresa informou, confere com a lei e
> as tabelas oficiais e barra a nota fora da regra, com o motivo, antes de ir ao governo.

## Sobre este repositório

É um espelho de leitura: o código é mantido no repositório principal do SendNF e sincronizado aqui a cada mudança.
Os testes de contrato com o OpenAPI rodam lá a cada mudança e toda semana. Achou um problema ou quer uma melhoria? Abra
uma [issue](https://github.com/sendnf/sendnf-js/issues) ou escreva para suporte@sendnf.com.

As versões saem daqui para o npm por trusted publishing (sem token guardado), com provenance: no npm, cada versão mostra
o commit e o workflow deste repositório que a gerou.

## Licença

MIT
