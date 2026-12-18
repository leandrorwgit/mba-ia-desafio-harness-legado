# Balcão

Central de chamados com API Express/Prisma, worker de triagem e front React/Vite.

## Como rodar

Pré-requisitos: Node.js LTS (22 ou superior), npm, Git e Docker com Docker Compose v2. Na raiz do clone, rode:

```bash
npm run dev:up
```

Se as dependências ainda não estiverem instaladas, o comando executa `npm ci` primeiro. Ele inicia um PostgreSQL 16 isolado, aplica migrations, carrega a seed e inicia API, worker e front. Repetir o comando mantém os processos existentes, reaplica migrations e executa a seed idempotente.

A saída informa o endereço da API, o endereço do front, o nome e a porta do banco daquela cópia, a pasta de anexos e a pasta de logs. Para parar somente essa cópia:

```bash
npm run dev:down
```

Os dados de execução ficam em `.balcao/`, ignorada pelo Git. O nome do projeto Docker deriva do caminho do checkout; portas livres são escolhidas para Postgres, API e Vite. Cada cópia tem volume, banco, anexos, processos e configuração `VITE_API_URL` próprios. O worker é um processo separado. Worktrees diferentes podem subir em paralelo.

A IA usa `AI_MODE=fake` por padrão e não precisa de chave. O banco do ambiente local é iniciado pelo Compose gerado em `.balcao/compose.yaml`; `docker-compose.yml` permanece como configuração original do projeto.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| Admin | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

## Gates

Rode todas as verificações com:

```bash
npm run gates
```

O comando executa todas as regras mesmo quando alguma falha. No final, imprime uma linha por violação (`ID arquivo`) e retorna código diferente de zero se houver falhas.

| Regra | Verificação |
|---|---|
| G1 | TypeScript `tsc --noEmit` na API e no front. |
| G2 | ESLint em todos os arquivos de `api/src/` e `web/src/`, sem warnings, variáveis/imports sem uso ou `any` explícito. |
| G3 | Vitest somente para `api/src/**/*.test.ts`; não exige banco. |
| G4 | Análise de imports TypeScript: HTTP não importa Prisma nem repositórios. |
| G5 | Scanner de fonte: `process.env` e `import.meta.env` ficam em `config/`. |
| G6 | Análise de imports TypeScript: serviços não dependem de Express, Multer ou HTTP. Inclui imports de tipo. |
| G7 | Scanner de imports: `openai` só aparece em `api/src/integrations/`. |
| G8 | Resolução de módulos TypeScript: `web/` não importa `api/`, inclusive por alias e imports de tipo. |
| G9 | Madge verifica ciclos em `api/src/` e `web/src/`. |
| G10 | Knip encontra arquivos, exports e dependências sem uso. |
| P1 | Componentes do front usam o transporte compartilhado em `web/src/api/`; chamadas `fetch` fora dele são barradas. |
| P2 | Caminho de anexos é configurável; o literal legado `/tmp/balcao/uploads` não pode aparecer fora de `api/src/config/`. |

P1 protege autenticação e URL base centralizadas. Para exercitar a violação versionada, rode `cp examples/gates/P1-direct-fetch.ts.example web/src/violacao-rede.ts`, depois `npm run gates`; remova o arquivo com `rm web/src/violacao-rede.ts`.

P2 protege o isolamento de anexos entre checkouts. Para exercitar a violação versionada, rode `cp examples/gates/P2-fixed-upload-path.ts.example api/src/services/violacao-upload.ts`, depois `npm run gates`; remova o arquivo com `rm api/src/services/violacao-upload.ts`.

O hook `.githooks/pre-commit` roda os dois checks de tipo e o ESLint antes de cada commit. `npm ci` e `npm run dev:up` instalam e configuram o hook para o worktree atual. Para testar os gates contra os exemplos do desafio: `bash kit-gates/verificar.sh . "npm run gates"`.

## Decisões de arquitetura

- Cada worktree recebe um projeto Docker, volume Postgres, banco lógico, porta, segredo local e pasta `UPLOAD_DIR` próprios. A URL da API é injetada no Vite daquela cópia; derrubar uma cópia usa somente o estado dela.
- A seed usa `upsert` para contas e só cria os chamados de demonstração ausentes.
- As rotas dependem de serviços injetados pelo composition root em `api/src/container.ts`. Serviços usam interfaces de repositório e domínio; não conhecem Express. Configuração de ambiente fica em `api/src/config/` e `web/src/config/`; OpenAI fica na integração.
- A API HTTP e seus contratos foram mantidos. A suíte caixa-preta continua sendo a referência de comportamento.
- `AGENTS.md` é o índice curto para agentes; `CLAUDE.md` aponta para ele. Decisões de cada erro e a mudança que o previne estão em [docs/incidentes.md](docs/incidentes.md).

## Testes

Os gates executam os testes unitários da API sem banco. A suíte caixa-preta original exige a API e o worker no ar:

```bash
cd blackbox
npm ci
API_URL=http://localhost:<porta-da-api> npm test
```

Para executar a suíte de integração é necessário um banco Postgres migrado e `DATABASE_URL_TEST` configurada; ela não faz parte do comando de gates.
