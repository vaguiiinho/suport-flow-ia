# Run: correção de "Não foi possível iniciar uma conversa agora." e deploy

- **Data:** 2026-11-29
- **Fluxo:** Enxuto (bug de configuração + ajustes de CI/CD)
- **Agentes:** orquestrador executou direto (sem subagentes); sem fallback de modelo.

## Problema e causa

Em produção (`https://suport-flow-ia.kangaroo-tech.net`), o chat falhava ao criar a sessão
anônima e o login do `/admin` voltava ao formulário.

O `docker-compose.yml` fixava `WEB_ORIGIN=http://localhost:3000` na API. Atrás do nginx o
navegador envia `Origin: https://<domínio>`, e o `TrustedOriginGuard` respondia
`403 Untrusted request origin` em `POST /anonymous-sessions` e `POST /auth/login`.

Durante a investigação apareceram falhas no pipeline de deploy, que nunca havia concluído.

## Commits

| Commit | Mudança |
|---|---|
| `b3f8b8b` | `WEB_ORIGIN` configurável no compose; mensagens de erro do login por status HTTP (401/403/429/503) |
| `e7b20c2` | Workflow aceita `CONTABO_DEPLOY_PATH` como variável ou secret |
| `d1235e6` | Checkout no job de deploy; nginx deixa de ser enviado; reinicia o nginx de `/root/projects/infra` |
| `7480573` | Deploy passa a usar `deploy/docker-compose.yml` (rede `projects-deploy-proxy`); volume `knowledge_files` declarado e montado em `/app/uploads` na API e no worker; nginx removido do compose raiz |
| `110a51f` | Compose de deploy usa a tag versionada `1.0.<run_number>` (`IMAGE_TAG`) |
| `2973ce2` | Actions atualizadas para versões Node 24 (checkout v7, buildx v4, login v4, build-push v7) |
| `0f3da34` | Script `apps/api/prisma/create-user.mjs` (`npm run user:create`) para criar atendentes extras ou resetar senha |

## Divergências aceitas

- Sem teste automatizado para a mensagem de erro do login (componente client sem suíte de UI).
- `create-user.mjs` validado por sintaxe e compatibilidade do hash scrypt; não executado
  localmente (sem `node_modules`/banco). Executado com sucesso no servidor.
- `nginx/default.conf` removido do repositório; o nginx é mantido no projeto de infra.

## Ação manual em produção

- `WEB_ORIGIN=https://suport-flow-ia.kangaroo-tech.net` no `.env` do deploy e
  `docker compose up -d --force-recreate api` (`restart` não relê o `env_file`).
- Usuário demo `demo@supportflow.local` criado com `create-user.mjs`
  (o seed só cria o primeiro usuário da organização).

## Verificação

- `npm run test --workspace @support-flow/web`: PASS.
- `npm run lint` / `typecheck`: não executados (dependências não instaladas na máquina local).
- Deploy run `46318958538`: PASS (versão `1.0.8`, api/worker healthy).
- Produção via `curl` com `Origin` do domínio: `POST /anonymous-sessions` 201;
  login demo 200; `/auth/session`, `/tickets`, `/knowledge/sources` 200.

## Follow-ups

- Rodar lint/typecheck com dependências instaladas.
- Avaliar teste de UI para os estados de erro do login e do chat.
- Mensagem do chat ao falhar a sessão ainda é genérica (não distingue 403/5xx).
