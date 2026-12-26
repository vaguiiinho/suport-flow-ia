# Run: login obrigatório e dados de demonstração

- **Data:** 2026-12-25
- **Spec:** `docs/specs/login-redirect-demo-data.md`
- **Agentes:** orquestrador fez planejamento, arquitetura, UI, implementação e testes; `reviewer` auditou o diff
  (aprovado, sem 🔴). Os demais agentes do fluxo Completo não foram acionados.

## Verificação
- `npm test`, `npm run lint`, build da API e do web, `tsc` do web e `npm run test:integration`: PASS.
- `npm run typecheck` e `npm run test:cov` não existem no `package.json` raiz.
- Baseline: `tsc` da API já falhava em `rag-evaluation.spec.ts` (TS1470).
- Navegador (Chromium, 360/768/1280 px): redirecionamento, login demo, senha errada, retorno à página, logout,
  API fora do ar e ausência de rolagem horizontal: PASS.
- Não verificado: indexação e respostas do chat com a OpenAI real (sem chave no ambiente).

## Divergências aceitas
- O seed é script de infraestrutura e grava via Prisma, sem Use Case; um teste garante a mesma versão de ingestão da API.

## Follow-ups
- Desligar `DEMO_USER_ENABLED` não desativa a conta demo já criada.
- `DEMO_USER_EMAIL` igual ao de um atendente real redefine a senha dele a cada boot.
- `BOOTSTRAP_ATTENDANT_*` definido depois do usuário demo é ignorado (já existe usuário).
- API e web em hosts diferentes não compartilham o cookie; o login exige o mesmo host.
- `POST /anonymous-sessions` continua acessível sem login.
- `deploy.yml` publica sem rodar testes nem lint (preexistente).
