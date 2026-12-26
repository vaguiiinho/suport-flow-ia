# Run: tela para criar e editar artigos

- **Data:** 2026-12-26
- **Fluxo:** orquestrador executou direto; `reviewer` não acionado. API sem mudanças.

## Comportamento
- "Novo artigo" e "Editar" abrem um formulário em `<dialog>`; PDFs aparecem na lista sem edição.
- Cada edição cria uma versão; a versão anterior responde no chat até a nova terminar de indexar.
- Passar de público para interno tira o artigo do chat na hora.
- Sessão expirada mantém o texto na tela. CSRF trocado por outra aba é renovado com uma nova tentativa.

## Verificação
- Testes, lint e builds: PASS.
- Navegador com API, worker e banco: criar, indexar, editar, Esc, sessão expirada e 360 px: PASS.

## Follow-ups
- Tela para excluir artigos e enviar PDFs (a API já suporta).
- O formulário limita o conteúdo a 50 mil caracteres; a API aceita 100 mil, mas o corpo da requisição para em 100 KB.
