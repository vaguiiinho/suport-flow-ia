# Run: Groq no lugar da OpenAI e busca textual

- **Data:** 2026-12-26
- **Decisão:** `docs/adr/0001-groq-e-busca-textual.md`
- **Agentes:** orquestrador executou direto; `reviewer` não acionado.

## Verificação
- Testes unitários, lint, build da API e do worker, integração da API e do worker: PASS.
- Migração aplicada sobre banco com dados do esquema anterior: trechos antigos indexados e job com falha de embedding reenfileirado.
- Fluxo seed → worker → chat com servidor Groq simulado: resposta com fonte; chave inválida gera fallback e log com status 401.
- Não verificado: Groq real (sem chave no ambiente).

## Follow-ups
- Remover colunas de embedding quando não houver mais necessidade de voltar à versão anterior.
- O visitante vê a mesma mensagem para "sem evidência" e "Groq indisponível"; só o log da API distingue.
- Avaliar qualidade das respostas e limites do plano gratuito com a chave real.
