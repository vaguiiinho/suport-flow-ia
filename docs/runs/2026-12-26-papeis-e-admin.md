# Run: papéis de acesso, administrador por env e login demo

- **Data:** 2026-12-26
- **Spec:** `docs/specs/papeis-e-admin.md`
- **Agentes:** orquestrador fez planejamento, implementação e testes; `reviewer` auditou o diff e apontou 1 🔴 (conta demo
  podia ser promovida a `ADMIN`), corrigido com teste. Sem nova rodada do `reviewer`.

## Verificação
- `npm test`, `npm run lint`, builds e testes de integração da API: PASS. `typecheck` e `test:cov` não existem na raiz.
- Baseline: `tsc` da API já falhava em `rag-evaluation.spec.ts` (TS1470).
- Sem Docker no ambiente: a integração rodou em PGlite (PostgreSQL embutido), não na imagem de produção.
- App real (API, worker e web) via HTTP: demo só no chat, admin no painel, PDF enviado e indexado: PASS.
- Não verificado: navegador, resposta da Groq e testes de integração do worker (código do worker não mudou).

## Follow-ups
- Tela para excluir documentos e trocar a versão de um PDF (a API já suporta).
- `DEMO_USER_EMAIL` igual ao de um usuário real o rebaixa para `DEMO` e redefine a senha.
- Conta demo antiga com e-mail personalizado continua `ATTENDANT` se a variável for removida.
- Trocar a senha do administrador não encerra sessões abertas; rebaixar um administrador exige SQL.
- `worker` e `web` recebem o `.env` inteiro no deploy.
- `deploy.yml` publica sem rodar testes nem lint (preexistente).
