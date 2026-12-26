# Login obrigatório e dados de demonstração

## Login obrigatório
- Toda página sem sessão válida redireciona para `/login?next=<página pedida>`; após entrar, volta para ela.
- Vale para todas as páginas, inclusive `/` (chat). Página nova nasce protegida (`apps/web/proxy.ts`).
- `proxy.ts` só confere se o cookie existe; `requireAttendant()` (`apps/web/lib/session.ts`) valida na API.
- API fora do ar mostra erro, não redireciona. `next` aceita só caminhos do próprio site.
- O cookie do atendente passa a ser `sf_attendant`, `path=/`. Quem estava logado entra de novo uma vez.
- Os endpoints anônimos da API não mudaram: a exigência de login no chat é da interface.

## Usuário demo
- `DEMO_USER_ENABLED=true` faz o seed criar `demo@supportflow.local` com senha `demo`
  (`DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` sobrescrevem). Desligado por padrão.
- Cada execução do seed redefine a senha e reativa o usuário. Desligar a flag não remove o usuário.

## Base de conhecimento demo
- `DEMO_KNOWLEDGE_ENABLED=true` faz o seed criar 6 artigos (5 públicos, 1 interno) e enfileirar a indexação.
- Idempotente: não recria artigo editado ou excluído; reenfileira os que falharam.
- As respostas do chat exigem `GROQ_API_KEY` na API; a indexação não usa API externa.
