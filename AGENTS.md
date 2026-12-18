# Balcão: guia rápido para agentes

## Ambiente

- Requisitos: Node.js 22+, npm, Git e Docker Compose v2.
- Subir (instala dependências se faltarem): `npm run dev:up`.
- Subir de novo é seguro; seed e migrations são reaplicadas.
- Derrubar somente esta cópia: `npm run dev:down`.
- Endereços, banco, anexos e logs são informados na saída; o estado fica em `.balcao/`.
- Rodar todos os gates: `npm run gates`.

## Contas da seed

- Admin: `admin@balcao.dev` / `Admin@123`.
- Atendente: `agente@balcao.dev` / `Agente@123`.
- Cliente: `cliente@balcao.dev` / `Cliente@123`.

## Limites de camada

- HTTP (`api/src/http/`) chama serviços; não importa Prisma nem repositórios.
- Serviços (`api/src/services/`) dependem de domínio, integrações e interfaces de repositório; não importam Express, Multer nem HTTP.
- `process.env` fica em `api/src/config/`; `import.meta.env` fica em `web/src/config/`.
- OpenAI só é importado em `api/src/integrations/`.
- O front não importa arquivos da API. Chamadas HTTP do front passam por `web/src/api/`.

Leia [README.md](README.md) para ferramentas dos gates, exceções e exemplos; [docs/incidentes.md](docs/incidentes.md) registra os aprendizados do harness. As rotas e as pastas fixas descritas no enunciado devem permanecer nos caminhos atuais.
