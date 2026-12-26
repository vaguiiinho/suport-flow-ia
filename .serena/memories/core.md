# Core

Repo = template/kit de orquestração de subagentes do Claude Code (pt-BR). Ainda NÃO há código de aplicação (sem package.json, sem src/); o conteúdo é config/markdown destinado a ser copiado para projetos NestJS + Next.js.

## Mapa
- `CLAUDE.md`: princípios globais (camadas DDD, fluxos Enxuto × Completo, regras de handoff/anti-looping, layout de docs/).
- `README.md`: guia de uso do kit (estrutura de pastas a copiar, como chamar `/feature`).
- `.claude/agents/*.md`: papéis de subagentes (planner, architect, ui-designer, frontend-dev, backend-dev, devops, tester, reviewer; sob demanda: stack-upgrader).
- `.claude/commands/feature.md`: orquestrador `/feature` (ordem dos agentes, padrões obrigatórios, fechamento em docs/runs/).
- `.claude/settings.json`: plugins do projeto (`frontend-design` → skill do `ui-designer`; `code-simplifier` → passo opcional do `/feature`). Declara, não instala; motivos das exclusões no README §6.3.
- `templates/ci-cd/`: CI/CD a copiar para o projeto-alvo (Actions, Dependabot, Dockerfiles, `deploy/vps/`). Fica fora de `.github/` de propósito: não deve rodar neste repo.
- `.serena/`: config Serena versionada (`project.yml`); `project.local.yml` é local/ignorado.
- `docs/{specs,adr,runs}/`: previstos pelo CLAUDE.md, ainda inexistentes; criados sob demanda pelos agentes.

## Invariantes
- Arquivo de agente só é registrado pelo Claude Code se começar com frontmatter YAML (`name`, `description`, `tools`, `model`). Sem frontmatter o agente some silenciosamente da lista de subagentes.
- Agente com `tools:` só enxerga MCP listado ali. `mcp__serena` está em architect, backend-dev, frontend-dev e stack-upgrader; fora do `reviewer` de propósito (Serena edita código).
- Padrões obrigatórios repetidos em `CLAUDE.md`, `feature.md`, `architect.md`, `backend-dev.md`, `tester.md`, `reviewer.md`: ao alterar uma regra (VO, UniqueEntityId, Use Case Input/Output/execute, camadas), propagar em todos.

## Outras memórias
- Stack-alvo dos projetos que usam o kit e versões: `mem:tech_stack`.
- Padrões de arquitetura/código exigidos pelos agentes (VOs, Use Cases, camadas, estrutura de pastas): `mem:conventions`.
- Comandos úteis (repo atual + projetos-alvo): `mem:suggested_commands`.
- Checklist ao concluir uma tarefa: `mem:task_completion`.
