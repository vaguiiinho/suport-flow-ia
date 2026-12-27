# Papéis de acesso, administrador e login demo

| Papel       | Chat | Tickets | Ver a base | Alterar a base (artigos, PDFs, reindexar) | Gerenciar usuários |
| ----------- | ---- | ------- | ---------- | ----------------------------------------- | ------------------ |
| `ADMIN`     | sim  | sim     | sim        | sim                                       | sim                |
| `ATTENDANT` | sim  | sim     | sim        | não                                       | não                |
| `CUSTOMER`  | sim  | não     | não        | não                                       | não                |
| `DEMO`      | sim  | não     | não        | não                                       | não                |

- A API decide (`user-role.ts`) e aplica (`PermissionGuard`, 403). `GET /auth/session` devolve `permissions`, que a web
  usa só para mostrar ou esconder. Rota com o guard e sem permissão declarada é negada.
- O login aceita e-mail ou usuário (`LoginIdentifier`), com 3 a 64 caracteres `a-z 0-9 . _ -`.

## Administrador

- `ADMIN_USER_EMAIL` + `ADMIN_USER_PASSWORD`: a cada início o seed cria ou promove o usuário e redefine a senha.
- Sem senha: só promove um usuário existente. Se ele não existir, a API não inicia.
- Trocar ou remover `ADMIN_USER_EMAIL` não rebaixa o administrador anterior. Para isso, use a tela de usuários.

## Gestão de usuários (`/admin/usuarios`)

- `GET /users`, `POST /users`, `PATCH /users/:id/role` e `PATCH /users/:id/status`, com a permissão `USERS_MANAGE`.
- Usuário novo é `CUSTOMER` ou `ATTENDANT`, escolha obrigatória na API, com e-mail e senha de 12 a 128 caracteres. A tela
  sugere `CUSTOMER`, o menor acesso. Tornar administrador é uma ação separada, e a tela só a oferece para atendentes.
- O chat exige login: o cliente usa a conta criada pelo administrador. Não há cadastro público.
- Um administrador pode trocar o papel, desativar e reativar outros usuários. O novo papel vale na hora, sem novo login.
- Desativar encerra as sessões abertas; reativar não as recupera.
- Ninguém altera a própria conta. Como quem age é sempre um administrador ativo, a organização nunca fica sem nenhum. As
  linhas são travadas na transação, para dois administradores não se rebaixarem ao mesmo tempo.
- Contas `DEMO` não podem ser alteradas pela tela.
- O usuário de `ADMIN_USER_EMAIL` volta a ser administrador ativo a cada início da API, mesmo que tenha sido rebaixado.

### Redefinir senha

- `PATCH /users/:id/password` define uma senha provisória e encerra todas as sessões do usuário.
- Valem as regras das outras ações: não na própria conta nem em contas `DEMO`. A conta com senha definida no servidor também é
  recusada (`MANAGED_ACCOUNT`).
- Não libera quem passou do limite de tentativas: a pessoa espera a janela terminar.

## Minha conta (`/conta`)

- `PATCH /account/password` com `currentPassword` e `newPassword`. Qualquer usuário logado troca a própria senha.
- Exige a senha atual. Os erros contam no mesmo limite de tentativas do login (429).
- A sessão atual continua; as outras sessões do usuário são encerradas.
- Contas `DEMO` e a de `ADMIN_USER_EMAIL` com `ADMIN_USER_PASSWORD` definida são recusadas (`DEMO_ACCOUNT`, `MANAGED_ACCOUNT`),
  porque o seed restauraria a senha no próximo início da API.

## Demo

- Login padrão: `demo` / `demo`. A conta antiga `demo@supportflow.local` vira `DEMO` na migration e é desativada pelo seed.
- `DEMO_USER_ENABLED` diferente de `true` desativa toda conta `DEMO`.
- O e-mail do administrador e o do demo não podem ser iguais, e uma conta `DEMO` nunca é promovida a `ADMIN`.
