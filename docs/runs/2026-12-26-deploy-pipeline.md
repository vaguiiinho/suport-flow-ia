# Run: correção do pipeline de deploy

- **Data:** 2026-12-26
- **Causa da falha (run 14):** `ADMIN_USER_PASSWORD` fora de 12 a 128 caracteres no `.env` da VPS; o seed parava a API.
- **Agentes:** orquestrador implementou; `reviewer` apontou 1 🔴 (reiniciar o nginx compartilhado podia derrubar outros
  sites), corrigido com `nginx -t && nginx -s reload`. Sem nova rodada do `reviewer`.

## Verificação
- `bash -n`, ShellCheck e actionlint (só avisos informativos SC2029): PASS.
- `deploy.sh` com Docker simulado: sucesso, rede ausente, senha curta, falha no backup e API não saudável: PASS.
- Não verificado: deploy real na VPS (sem Docker no ambiente). Testes da aplicação não rodados: só infraestrutura mudou.

## Follow-ups
- Pipeline publica sem rodar testes nem lint.
- O backup não inclui o volume `knowledge_files` (PDFs).
- Portas 3001 e 3000 ficam publicadas em todas as interfaces da VPS, contornando o nginx.
- Dois pushes próximos podem terminar o build fora de ordem e publicar a versão mais antiga por último.
