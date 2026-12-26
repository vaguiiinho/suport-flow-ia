// Demo articles. Each familyId is a fixed UUID v4 so the seed can recognise articles it already created.
export const DEMO_ARTICLES = [
  {
    familyId: "0b6f5d0e-6f0a-4c39-9a55-2f1c7d3e8a01",
    visibility: "PUBLIC",
    title: "O que é o SupportFlow AI e como usar o assistente",
    content: `O SupportFlow AI é uma central de suporte com um assistente que responde dúvidas usando uma base de conhecimento aprovada.

Como fazer uma pergunta:
1. Abra a página inicial e localize a seção "Como podemos ajudar?".
2. Escreva sua dúvida no campo "Sua mensagem". O limite é de 4000 caracteres.
3. Clique em "Enviar mensagem" e aguarde enquanto o assistente busca as fontes.

Para receber respostas melhores, faça uma pergunta por vez e informe o contexto, como a tela em que você está e a mensagem de erro exibida.`
  },
  {
    familyId: "1c7a6e1f-7a1b-4d4a-8b66-3a2d8e4f9b02",
    visibility: "PUBLIC",
    title: "De onde vêm as respostas do assistente e o que são as fontes",
    content: `O assistente responde somente com base em artigos e PDFs públicos aprovados na base de conhecimento. Abaixo de cada resposta aparecem as fontes usadas, com o título do documento e, no caso de PDFs, o número da página.

Quando não há evidência suficiente na base, o assistente não inventa uma resposta. Ele mostra um aviso de fallback seguro e oferece a opção de solicitar atendimento humano.

Documentos marcados como internos nunca são usados nas respostas do chat.`
  },
  {
    familyId: "2d8b7f20-8b2c-4e5b-9c77-4b3e9f5a0c03",
    visibility: "PUBLIC",
    title: "Como abrir um chamado para atendimento humano",
    content: `Quando o assistente não consegue resolver a dúvida, você pode abrir um chamado:
1. Clique em "Solicitar atendimento humano", abaixo da conversa.
2. Informe um e-mail ou telefone para retorno.
3. Marque a caixa de confirmação.
4. Clique em "Criar chamado confirmado".

O chamado só é criado depois da sua confirmação. Ao final, a tela mostra o número do chamado, que começa com TCK. Guarde esse número para acompanhar o atendimento.`
  },
  {
    familyId: "3e9c8a31-9c3d-4f6c-8d88-5c4fa06b1d04",
    visibility: "PUBLIC",
    title: "O que significa cada estado de um chamado",
    content: `Um chamado pode estar em um destes estados:
- Aberto: o chamado foi registrado e aguarda um atendente.
- Em andamento: um atendente está trabalhando no chamado.
- Resolvido: o atendente concluiu a solução.
- Fechado: o atendimento foi encerrado.

A prioridade pode ser baixa, média, alta ou urgente. Chamados abertos pelo chat começam com prioridade média, e a equipe pode ajustá-la.`
  },
  {
    familyId: "4fad9b42-ad4e-4a7d-9e99-6d5ab17c2e05",
    visibility: "PUBLIC",
    title: "Não consigo entrar: problemas comuns de login",
    content: `Se o login falhar, verifique a mensagem exibida:
- "E-mail ou senha inválidos": confira se o e-mail está completo e se a tecla Caps Lock está desligada.
- "Muitas tentativas de login": o acesso fica bloqueado temporariamente após várias senhas erradas. Aguarde alguns minutos antes de tentar de novo.
- "Autenticação indisponível no momento": o serviço está fora do ar. Tente novamente mais tarde.

A sessão expira depois de algumas horas. Quando isso acontece, o sistema volta para a página de login e, após entrar, você retorna à página em que estava.`
  },
  {
    familyId: "5abeac53-be5f-4b8e-8faa-7e6bc28d3f06",
    visibility: "INTERNAL",
    title: "Guia do atendente: triagem de chamados",
    content: `Roteiro sugerido para o atendente no painel "Operação de suporte":
1. Comece pelos chamados com estado Aberto e maior prioridade.
2. Mude o estado para Em andamento ao assumir o chamado.
3. Leia o resumo e entre em contato pelo e-mail ou telefone informado.
4. Marque como Resolvido quando a solução for entregue e como Fechado quando o atendimento for encerrado.

Se a mesma dúvida aparecer várias vezes, registre a resposta em um artigo público da base de conhecimento para que o assistente passe a respondê-la.`
  }
];
