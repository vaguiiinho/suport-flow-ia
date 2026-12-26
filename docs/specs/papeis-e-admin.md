# Papéis de acesso, administrador e login demo

| Papel | Chat | Tickets | Ver a base | Alterar a base (artigos, PDFs, reindexar) |
| --- | --- | --- | --- | --- |
| `ADMIN` | sim | sim | sim | sim |
| `ATTENDANT` | sim | sim | sim | não |
| `DEMO` | sim | não | não | não |

- A API decide (`user-role.ts`) e aplica (`PermissionGuard`, 403). `GET /auth/session` devolve `permissions`, que a web
  usa só para mostrar ou esconder. Rota com o guard e sem permissão declarada é negada.
- O login aceita e-mail ou usuário (`LoginIdentifier`), com 3 a 64 caracteres `a-z 0-9 . _ -`.

## Administrador
- `ADMIN_USER_EMAIL` + `ADMIN_USER_PASSWORD`: a cada início o seed cria ou promove o usuário e redefine a senha.
- Sem senha: só promove um usuário existente. Se ele não existir, a API não inicia.
- Trocar ou remover `ADMIN_USER_EMAIL` não rebaixa o administrador anterior.

## Demo
- Login padrão: `demo` / `demo`. A conta antiga `demo@supportflow.local` vira `DEMO` na migration e é desativada pelo seed.
- `DEMO_USER_ENABLED` diferente de `true` desativa toda conta `DEMO`.
- O e-mail do administrador e o do demo não podem ser iguais, e uma conta `DEMO` nunca é promovida a `ADMIN`.
