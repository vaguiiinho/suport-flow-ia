# Tech Stack

## Este repo
- Apenas Markdown/YAML; sem runtime, build ou testes próprios.
- Idioma dos docs e agentes: português (pt-BR).

## Stack-alvo (projetos que adotam o kit)
- Backend: NestJS + TypeScript + Prisma, DDD/Clean Architecture.
- Frontend: Next.js App Router, Tailwind, Server Components por padrão, Server Actions para mutações.
- Testes: unit (VOs, entidades, Use Cases com repositório in-memory) + e2e de rotas.
- Modelos de agentes: architect=opus; backend-dev/tester=sonnet (ver frontmatter de cada agente). Fallback para modelo disponível registrado em docs/runs/.

## Ambiente local (dev)
- Linux/WSL2, zsh, Node via nvm.
- Plugins: Serena (MCP) e claude-mem; o worker do claude-mem exige Bun em `~/.bun/bin` (porta 37700).
