# Run: trocar a própria senha

Spec: seção "Minha conta" de `docs/specs/papeis-e-admin.md`. Feito na sessão principal, sem subagentes.

- **Decisão:** a conta com senha definida no `.env` do servidor não troca a senha pela tela, porque o seed a restauraria.
- **Verificação:** lint, testes unitários e de integração, e navegador (360 e 1280 px) com as imagens de produção: PASS.
- **Follow-up:** quem esquece a senha ainda depende do script `create-user.mjs` no servidor; falta o administrador redefini-la
  pela tela.
