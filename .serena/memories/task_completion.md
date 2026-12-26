# Task Completion

## Este repo (kit)
- Agentes novos/alterados: frontmatter YAML válido na linha 1.
- Regra alterada → propagar em CLAUDE.md, feature.md e agentes que a repetem (ver `mem:core`).
- Atualizar README.md se a estrutura de pastas/agentes mudar.

## Projetos-alvo
- `npm run lint`, `npm run typecheck`, `npm run test` (e `npm run test:cov` no fluxo completo) passando; separar baseline × regressão.
- Fluxo completo: registrar `docs/runs/<feature>.md` (agentes, divergências aceitas, follow-ups, estado dos testes).
- Commit só com testes passando.
