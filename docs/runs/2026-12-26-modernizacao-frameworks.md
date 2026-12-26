# Run: atualização dos frameworks e código depreciado

Fluxo enxuto, sem subagentes.

- NestJS 11 → 12, Next 16.3 → 16.5, React 19.3, TypeScript 5.9 → 6, Prisma 6.12 → 6.19, multer 2.5, pdfjs 6.5, dotenv 18.
- `forRoutes("*")` → `forRoutes("{*path}")`, `FormEvent` → `SubmitEvent`, `tseslint.config` → `defineConfig`.
- O lint agora falha ao usar API depreciada (`@typescript-eslint/no-deprecated`).
- O Prisma passou a ser instalado no `node_modules` da raiz; o Dockerfile da API foi ajustado.

## Verificação

- lint, 69 testes unitários e 14 de integração: PASS.
- Imagens Docker dos três serviços, juntas: migrations, login, envio e indexação de PDF e páginas: PASS, sem avisos no log da API.
- Não verificado: interação em navegador e resposta real da Groq.

## Follow-ups

- Prisma 7: exige driver adapter e `prisma.config.ts`. Restam 4 alertas altos do `npm audit`, todos na CLI do Prisma.
- `npm run typecheck`, citado no `CLAUDE.md`, não existe. O `tsc` da API acusa um erro antigo em `rag-evaluation.spec.ts`.
