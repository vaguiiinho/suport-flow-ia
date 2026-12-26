---
description: "Orchestrator: Fluxo de Execução de Features e Tarefas"
argument-hint: "<descrição da feature ou caminho da spec>"
---

# Orchestrator: Fluxo de Execução de Features e Tarefas

Tarefa: $ARGUMENTS

## Objetivo
Coordenar a entrega com qualidade técnica, aderência arquitetural e testes, minimizando handoffs e rework.

## Padrões obrigatórios (valem para todos os agentes)
1. **Value Objects:** conceitos com validação viram VOs imutáveis com `create()` e `equals()`.
2. **ID compartilhado:** toda entidade usa `UniqueEntityId` (UUID v4) em `src/shared/domain/value-objects/unique-entity-id.vo.ts`.
3. **Use Cases isolados:** um arquivo por caso de uso, exportando `XxxInput`, `XxxOutput` e a classe com único método público `execute(input): Promise<Output>`. Output só com primitivos.
4. **Camadas:** `domain/` e `application/` livres de NestJS/Prisma; Prisma apenas em `infrastructure/`; HTTP apenas em `presentation/`.
5. **Stack atual:** última versão estável e compatível; nenhuma API depreciada nova; recursos nativos do framework antes de código próprio.
6. **UI:** responsiva (mobile-first), moderna e futurista, com gradientes vindos dos tokens do Design System e contraste AA.

## 1. Seleção do caminho
- **Completo** (feature nova, regra de domínio, schema, segurança):
  `planner` → `architect` → `ui-designer` (se houver tela nova) → `backend-dev`/`frontend-dev` → `code-simplifier` (opcional) → `devops` (se mudar env, Docker, CI ou deploy) → `tester` → `reviewer`.
- **Enxuto** (bug, ajuste local, refatoração pequena):
  spec delta curta → dev → `tester` → `reviewer` (rodada única).
- **Só infraestrutura** (pipeline, Docker, deploy): `devops` → `reviewer`.
- **Só atualização de dependências:** `stack-upgrader` → `reviewer`. Não misture upgrade de major com feature.
- Backend e frontend podem rodar em paralelo quando o contrato da API já estiver definido.
- Se o modelo configurado (`opus`/`sonnet`) estiver indisponível, use o disponível e registre no run.

## 2. Etapas
1. **Spec** — `planner` grava `docs/specs/<feature>.md` com VOs, Use Cases (Input/Output) e critérios de aceite.
2. **Arquitetura** — `architect` valida contratos, schema e fronteiras; ADR em `docs/adr/` só para decisões duradouras.
3. **Design** — `ui-designer` apenas para telas/fluxos novos.
4. **Implementação** — dev implementa orientado por testes, seguindo os padrões acima.
5. **Simplificação (opcional)** — `code-simplifier:code-simplifier` (plugin) só no fluxo Completo e quando o diff ficou complexo ou duplicado. Limite-o aos arquivos alterados, sem mudar comportamento nem os padrões acima; as convenções do repositório prevalecem sobre as do plugin. Sempre antes do `tester`. Se o plugin não estiver instalado, pule.
6. **Infraestrutura** — `devops` apenas se houver mudança de env, Docker, CI ou deploy.
7. **Verificação** — `tester` roda `npm run test`, `npm run typecheck`, `npm run lint`, `npm run test:cov` e separa baseline × regressão.
8. **Revisão** — `reviewer` aplica a checklist; nova rodada só para 🔴 bloqueadores.

## 3. Handoff entre etapas
Resumo (≤ 3 parágrafos) · arquivos criados/alterados · comandos e status (PASS/FAIL) · bloqueadores. Detalhes via `git diff`.

## 4. Fechamento
- Registrar em `docs/runs/<feature>.md`: agentes acionados, divergências aceitas, follow-ups e estado final dos testes.
- Commit final apenas com testes passando.
