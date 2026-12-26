# Suggested Commands

## Este repo
- Sem scripts npm. Validação = revisão manual de markdown/frontmatter.
- Listar agentes sem frontmatter: `for f in .claude/agents/*.md; do head -1 "$f" | grep -q '^---' || echo "$f"; done`
- Saúde do claude-mem: `curl -s http://127.0.0.1:37700/api/health`
- Checar referências de memórias Serena: `serena memories check`

## Projetos-alvo (placeholders do CLAUDE.md §6; ajustar ao repo real)
- `npm run test` · `npm run typecheck` · `npm run lint` · `npm run test:cov`

## Shell
- zsh: `echo ======` falha (expansão de `=`); citar strings que começam com `=`. Globs sem match dão erro (`no matches found`) em vez de passar literal.
