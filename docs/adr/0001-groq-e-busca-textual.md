# ADR 0001: Groq para respostas e busca textual no Postgres

- **Data:** 2026-12-26
- **Estado:** aceita

## Contexto
O chat dependia da OpenAI para embeddings e respostas. A decisão do produto é usar somente a Groq, cuja
documentação não lista modelos de embeddings.

## Decisão
- Respostas: Groq em `/chat/completions` com `json_schema` estrito (a API `/responses` da Groq está em beta).
- Busca: full-text search em português no Postgres, sem diferenciar acentos, sobre título e conteúdo. A coluna
  `KnowledgeChunk.searchVector` é mantida por trigger.
- A busca aceita correspondência parcial; o modelo recusa quando os trechos não respondem, e o chat oferece atendimento humano.

## Consequências
- Uma única chave externa (`GROQ_API_KEY`), usada só pela API. A indexação não depende de serviço externo.
- Sinônimos não são encontrados: os artigos devem usar as palavras que o cliente usa.
- As colunas de embedding ficam sem uso para permitir voltar à versão anterior; remover em migração futura.
