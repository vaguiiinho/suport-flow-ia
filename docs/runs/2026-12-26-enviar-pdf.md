# Run: enviar PDF pelo painel

- **Data:** 2026-12-26
- **Fluxo:** Enxuto; orquestrador executou direto, `reviewer` não acionado. API sem mudanças.

## Comportamento
- "Enviar PDF" aparece só para `ADMIN` e pede arquivo, título (sugerido pelo nome do arquivo) e visibilidade.
- O PDF entra na lista como "Indexando…" e passa a "Ativo" sozinho.

## Verificação
- Testes, lint e build do web: PASS.
- Chromium com API, worker e banco (PGlite): sem arquivo, arquivo falso, Esc, envio com CSRF trocado, indexação, 360 px e
  demo sem acesso: PASS.

## Follow-ups
- O nginx de produção fica fora deste repositório: `client_max_body_size` precisa ser maior que 10 MB (o padrão é 1 MB).
