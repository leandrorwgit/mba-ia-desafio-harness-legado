# Registro de incidentes do harness

Cada ocorrência abaixo gerou um enforcement ou uma instrução que impede o mesmo erro de passar despercebido.

1. **Alias de módulo escapava do G8.** Na primeira versão, o agente conferia apenas caminhos relativos; uma importação por alias do `web/tsconfig.json` passaria sem ser notada. O G8 agora resolve imports com a API do TypeScript, incluindo aliases e imports de tipo. Correção: [`3026a7c`](https://github.com/leandrorwgit/mba-ia-desafio-harness-legado/commit/3026a7c).
2. **Seed duplicava dados no segundo start.** O código legado criava as três contas e os chamados de demonstração sem verificar se já existiam. A seed agora usa `upsert` nas contas e só insere chamados ausentes. Correção: [`6fe86c3`](https://github.com/leandrorwgit/mba-ia-desafio-harness-legado/commit/6fe86c3).
3. **Processo vivo não garantia front acessível.** A primeira versão do launcher considerava suficientes os PIDs e a porta livre, sem esperar que a API e o Vite respondessem. O start agora consulta os dois endereços, verifica os processos e encerra a cópia com os logs se o bind falhar. Correção: [`64db08e`](https://github.com/leandrorwgit/mba-ia-desafio-harness-legado/commit/64db08e).
4. **Configuração do hook podia ser compartilhada por worktrees.** A revisão encontrou `core.hooksPath` sendo gravado na configuração comum do clone. O instalador habilita configuração por worktree e grava o caminho do hook no `config.worktree` de cada cópia. Correção: [`64db08e`](https://github.com/leandrorwgit/mba-ia-desafio-harness-legado/commit/64db08e).
