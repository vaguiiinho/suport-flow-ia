# Atendimento humano dentro do chat

O ticket é a continuação da conversa: o atendente responde no painel e a resposta aparece no mesmo chat. Fora do escopo:
Telegram, e-mail, responsável, notas internas e filtros. O login continua obrigatório em todas as páginas.

## Regras

1. Ticket **ativo**: `OPEN` ou `IN_PROGRESS`. A conversa fica `ESCALATED` enquanto tiver algum ticket ativo; senão, `OPEN`.
   Vale ao criar o ticket, mudar o estado e reabrir. Ticket e conversa mudam na mesma transação, com a linha da conversa travada.
2. Conversa `ESCALATED`: a mensagem do cliente é gravada e a IA **não** responde. Conversa `OPEN`: a IA responde como hoje.
3. Uma resposta da IA iniciada antes do ticket ser criado ainda é gravada. Conversa `CLOSED` recusa mensagens (409).
4. O atendente só responde a ticket ativo (senão 409 `TICKET_NOT_ACTIVE`). A primeira resposta muda `OPEN` para `IN_PROGRESS`,
   com evento de auditoria.
5. Mensagens `SYSTEM` marcam no histórico a abertura do atendimento humano (com o número do ticket) e o retorno da IA,
   só quando a conversa muda de estado de fato.
6. Quem atendeu fica gravado na mensagem. O painel mostra o login; o cliente vê só "Atendente", e a API pública nunca
   devolve login nem id do atendente.
7. A sessão anônima criada por alguém logado pertence a esse usuário (`userId`). Se outro usuário, ou ninguém, usar o mesmo
   cookie, a sessão é inválida (401). Sessão sem dono só vale para quem não está logado, para um futuro chat público. Criar outra sessão no mesmo navegador revoga a anterior. A migration revoga as
   sessões antigas, que não têm dono.
8. O limite de mensagens por minuto vale também na conversa `ESCALATED`. Conteúdo: 1 a 4000 caracteres, sem só espaços (VO `MessageContent`).

## Banco

- `MessageRole` ganha `ATTENDANT`; `Message.authorUserId` (UUID, nulo, FK `User`, `SET NULL`).
- `AnonymousSession.userId` (UUID, nulo, FK `User`, `CASCADE`); sessões existentes recebem `revokedAt`.

## API (prefixo `/api/v1`)

| Rota                                             | Quem                           | Resposta                                                        |
| ------------------------------------------------ | ------------------------------ | --------------------------------------------------------------- |
| `GET /conversations/:conversationId/messages`    | sessão anônima dona            | `ChatHistory`                                                   |
| `POST /conversations/:conversationId/messages`   | sessão anônima dona            | como hoje; em `ESCALATED`, `answer: null` e `ticketDraft: null` |
| `GET /tickets`                                   | `TICKETS_MANAGE`               | `Ticket[]` com `awaitingReply`                                  |
| `GET /tickets/:ticketId`                         | `TICKETS_MANAGE`               | `Ticket` + `messages: PanelMessage[]` + `chatAvailable`         |
| `POST /tickets/:ticketId/messages` `{ content }` | `TICKETS_MANAGE`, CSRF, origem | 201 `PanelMessage`                                              |
| `PATCH /tickets/:ticketId`                       | como hoje                      | como hoje, com a regra 1                                        |

```ts
type ChatHistory = {
  mode: "AI" | "HUMAN"; // HUMAN = conversa ESCALATED
  ticketNumber: string | null; // ticket ativo mais recente
  messages: ChatMessage[]; // as 200 últimas, da mais antiga para a mais nova
};
type ChatMessage = {
  id: string;
  role: "USER" | "ASSISTANT" | "ATTENDANT" | "SYSTEM";
  content: string;
  citations: { chunkId: string; sourceId: string; sourceVersion: number; title: string; page: number | null }[];
  fallback: boolean; // ASSISTANT sem citações
  createdAt: string;
};
type PanelMessage = ChatMessage & { authorLogin: string | null };
// Ticket: campos atuais (description, contactEmail e contactPhone inclusos), sem idempotencyKey, mais:
// awaitingReply: ticket ativo cuja última mensagem de uma pessoa (USER ou ATTENDANT) é do cliente
// chatAvailable: o cliente ainda consegue abrir a conversa (sessão anônima válida)
```

Ids de rota inválidos: 400. Ticket de outra organização: 404. Erros de regra trazem `code`.

## Web

- **Chat:** ao abrir, recupera a conversa (`GET /anonymous-sessions/current`, depois o histórico; 401 = conversa nova). Em `HUMAN`:
  aviso com o número do chamado, sem o formulário de abertura, e busca novidades a cada 5 s só com a aba visível. Quando volta
  para `AI`, a IA responde e um novo chamado pode ser aberto. Botão "Nova conversa" só em `AI`.
- **Login expirado:** o chat não cria sessão nova sem login. Avisa, mantém o texto e retoma a mesma conversa depois do login.
- **Outra aba:** se a conversa do navegador mudou, o chat passa para a atual em vez de criar outra. Depois de um atendimento,
  segue buscando novidades, para uma reabertura aparecer sozinha.
- **Lista de tickets:** prioridade em português, selo "Aguardando resposta" e link para o detalhe.
- **Detalhe (`/admin/tickets/[ticketId]`):** contato (com `mailto:`/`tel:`), descrição, conversa completa, estado, prioridade e
  campo de resposta; atualiza a cada 5 s com a aba visível, sem perder o texto digitado. Ticket inativo: sem campo, com a dica de reabrir.
  Login expirado com resposta digitada: avisa em vez de sair da página. Sem `chatAvailable`: orienta a usar o contato.
- **Virar artigo:** em ticket `RESOLVED` ou `CLOSED`, quem tem `KNOWLEDGE_MANAGE` abre o formulário de artigo já preenchido com o
  resumo e as respostas do atendente. Começa como interno, com aviso para revisar e remover dados pessoais antes de publicar.

## Use cases

`ListVisitorMessages`, `SendTicketReply`, `GetTicketDetail`, `ListTickets`, `UpdateTicket`: um arquivo cada, com `Input`, `Output`
e `execute()`. O código antigo só migra se for tocado por estas regras.

## Aceite

- Cliente pergunta, abre chamado, escreve de novo sem erro; atendente responde; o cliente vê a resposta, inclusive após recarregar.
- Ao resolver, a próxima pergunta é respondida pela IA; ao reabrir, volta para o atendente.
- Outro usuário no mesmo navegador não vê a conversa. Outra organização não vê o ticket.
- Duas mudanças simultâneas não deixam a conversa em estado diferente do que os tickets indicam.
