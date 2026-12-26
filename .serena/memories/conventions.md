# Conventions

## Kit (este repo)
- Agente = `.claude/agents/<nome>.md` com frontmatter (`name`, `description` com gatilhos de uso, `tools`, `model`) + seções: Papel, Quando ser acionado, Diretrizes, Handoff.
- Comandos = `.claude/commands/<nome>.md` com frontmatter `description` e `argument-hint`; usar `$ARGUMENTS`.
- Handoff entre agentes: resumo ≤3 parágrafos · arquivos alterados · comandos + PASS/FAIL · bloqueadores. Sem colar código; usar git diff.
- Revisão: só 🔴 (arquitetura, segurança, testes falhando, regra de negócio) gera rework; 🟡/🟢 vira follow-up em `docs/runs/`.

## Padrões impostos aos projetos-alvo
- Estrutura: `src/shared/domain/{value-objects,errors}/` + `src/modules/<modulo>/{domain,application/use-cases,infrastructure,presentation}/`.
- `domain/` e `application/` sem NestJS/Prisma/Express/React; Prisma só em `infrastructure/`; HTTP só em `presentation/`.
- VOs imutáveis: `create()` valida, `equals()`.
- IDs: sempre `UniqueEntityId` (UUID v4) em `src/shared/domain/value-objects/unique-entity-id.vo.ts`; nada de ID por módulo.
- Use Case: um arquivo `xxx.use-case.ts` exportando `XxxInput`, `XxxOutput`, `XxxUseCase` com único método público `execute(input): Promise<XxxOutput>`; Output só primitivos; deps por construtor via portas; wiring Nest via `useFactory`.
- Entidades: `create()` / `restore()` + métodos de comportamento, sem setters.
- ORM para CRUD; SQL raw só para agregações, `FOR UPDATE`, performance. Não publicar eventos sem consumidores.
- Stack: última versão estável E compatível (`latest` do npm pode ser RC; checar peerDependencies); nada depreciado; recurso nativo antes de código próprio.
- UI: mobile-first (360/768/1280/1920), futurista com gradientes em tokens `@theme`, contraste AA.
- Frontend: `'use client'` só nas folhas (`web/features/`); acesso a API em módulos `server-only`.
