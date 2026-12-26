# Run: testes no pipeline, atualizar e excluir documentos, gestão de usuários

- **Data:** 2026-12-26
- **Spec:** `docs/specs/papeis-e-admin.md`. Exemplos para teste manual em `docs/exemplos/`.
- **Agentes:** orquestrador implementou e testou; `reviewer` aprovou sem 🔴. Duas sugestões foram aplicadas: encerrar sessões
  também ao reativar e compartilhar o token CSRF entre mudanças simultâneas.
- **Branches (empilhadas):** `ci/lint-e-testes` → `feat/atualizar-excluir-documentos` → `feat/gestao-de-usuarios`.

## Decisões
- Documentos têm atualizar e excluir. Na atualização, a versão atual responde até a nova ser indexada.
- O painel virou três rotas com abas, com dados buscados no servidor.

## Verificação
- Lint, testes unitários e de integração (API e worker) em PostgreSQL 18 real com pgvector: PASS.
- Navegador (Chromium), em 1280 e 360 px, com API, worker e web reais: PDF enviado, atualizado e excluído; usuário criado,
  promovido, desativado e reativado; atendente e demo sem acesso: PASS.
- Bug encontrado e corrigido: atualizar um PDF dava 400, porque o limite de partes do upload era 4 e o multer aborta ao
  atingi-lo.
- Não verificado: resposta da Groq com os PDFs de exemplo (sem chave no ambiente).
- Baseline: `tsc` da API falha em `rag-evaluation.spec.ts` (TS1470), fora do build.

## Follow-ups
- Redefinir a senha de um usuário pela tela; hoje, use `prisma/create-user.mjs` com `USER_RESET_PASSWORD=true`.
- Mudar só o título ou a visibilidade de um PDF exige reenviar o arquivo.
- O worker encerra se perder a conexão com o banco; em produção, o Docker o reinicia.
- Registrar promoções e desativações em `AuthEvent`; hoje ficam só no log da API.
- PR não roda build nem typecheck; erro de tipo só aparece no build da `main`, antes do deploy.
