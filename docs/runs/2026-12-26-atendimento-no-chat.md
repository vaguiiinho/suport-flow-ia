# Run: atendimento humano dentro do chat

Spec: `docs/specs/atendimento-no-chat.md`. Fluxo completo do `/feature`.

- **Agentes:** `backend-dev` e `frontend-dev` em paralelo, `reviewer` em duas rodadas. Planejamento, arquitetura e testes integrados
  foram feitos na sessão principal, sem `planner`, `architect`, `ui-designer` e `tester`.
- **Revisão:** 1ª rodada reprovada (login expirado perdia o chamado e deixava a conversa sem dono); 2ª rodada aprovada.

## Verificação

- lint, 98 testes unitários e 15 de integração: PASS.
- Navegador (Chromium, 360 e 1280 px) com as imagens de produção: fluxo completo, login expirado dos dois lados, duas abas,
  reabertura, artigo a partir do ticket e troca de usuário: PASS.
- Migration aplicada sobre um banco com dados: PASS.
- Não verificado: resposta real da Groq (a IA respondeu com o fallback).

## No deploy

- As sessões de chat atuais são encerradas. Tickets já abertos mostram no painel que o cliente precisa ser respondido pelo contato.

## Follow-ups

- Reenvio após falha de rede pode duplicar a mensagem: falta uma chave de idempotência.
- `Output` dos use cases de ticket expõe `Date`; mapear para string ISO.
- Aviso para a equipe quando chega um ticket (Telegram ou e-mail), responsável, notas internas e filtros.
- Texto da página inicial ainda cita "recuperação semântica".
