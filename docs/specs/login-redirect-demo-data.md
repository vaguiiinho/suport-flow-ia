# Login obrigatório e dados de demonstração

## Login obrigatório
- Toda página sem sessão válida redireciona para `/login?next=<página pedida>`; após entrar, volta para ela.
- Vale para todas as páginas, inclusive `/` (chat). Página nova nasce protegida (`apps/web/proxy.ts`).
- `proxy.ts` só confere se o cookie existe; `requireAttendant()` (`apps/web/lib/session.ts`) valida na API.
- API fora do ar mostra erro, não redireciona. `next` aceita só caminhos do próprio site.
- O cookie do atendente passa a ser `sf_attendant`, `path=/`. Quem estava logado entra de novo uma vez.
- Os endpoints anônimos da API não mudaram: a exigência de login no chat é da interface.

## Usuário demo
- Substituído por `docs/specs/papeis-e-admin.md`.

## Base de conhecimento demo
- `DEMO_KNOWLEDGE_ENABLED=true` faz o seed criar 6 artigos (5 públicos, 1 interno) e enfileirar a indexação.
- Idempotente: não recria artigo editado ou excluído; reenfileira os que falharam.
- As respostas do chat exigem `GROQ_API_KEY` na API; a indexação não usa API externa.
