# CLAUDE.md — whatsapp-uniform-order-bot

> Linha de teste adicionada só para demonstrar staging e commit na prática.

## Contexto

- **Projeto**: chatbot de WhatsApp (via Cloud API oficial da Meta) para uma empresa fictícia de fardamentos. Coleta especificações de pedidos (peça, tecido, cor, personalização, tamanhos/quantidades, prazo) e encaminha para um humano fechar o orçamento. Projeto pessoal de portfólio.
- **Autor**: iniciante em backend, em transição de carreira (Design Gráfico → TI), aprendendo Node.js/APIs/banco de dados na prática.
- **Stack prevista**: Node.js + Express, PostgreSQL (ou Redis para estado de sessão), WhatsApp Cloud API, Cloudinary (upload de imagem). Deploy (Render/Railway) e Docker entram em fase posterior.
- **Estágio de aprendizado — construir em camadas, nesta ordem**:
  1. Webhook básico (receber e responder mensagem de teste)
  2. Máquina de estados da conversa
  3. Botões e listas interativas do WhatsApp
  4. Upload de arquivo (logo do cliente)
  5. Persistência em banco de dados
- **Regra de ritmo**: não avançar para a próxima camada sem confirmar com o autor que a anterior foi entendida, não só implementada. Preferir poucos passos bem explicados a muitos passos de uma vez.
- **Idioma**: comentários e explicações em português; nomes de variáveis/funções em inglês (convenção do próprio código).

## Instruções

Diretrizes de comportamento para reduzir erros comuns de LLMs ao codar. Mesclar com as instruções específicas do projeto quando houver conflito — o contexto do projeto acima tem prioridade.

**Tradeoff**: estas diretrizes priorizam cautela em vez de velocidade. Para tarefas triviais, use bom senso.

### 1. Pense antes de codar

Não assuma. Não esconda confusão. Exponha os tradeoffs.

Antes de implementar:
- Declare suas suposições explicitamente. Se houver incerteza, pergunte.
- Se existem múltiplas interpretações, apresente-as — não escolha silenciosamente.
- Se existe uma abordagem mais simples, diga isso. Questione quando fizer sentido.
- Se algo não está claro, pare. Nomeie o que está confuso. Pergunte.

### 2. Simplicidade antes de tudo

O mínimo de código que resolve o problema. Nada especulativo.
- Nenhuma funcionalidade além do que foi pedido.
- Nenhuma abstração para código de uso único.
- Nenhuma "flexibilidade" ou "configurabilidade" que não foi solicitada.
- Nenhum tratamento de erro para cenários impossíveis.
- Se você escreveu 200 linhas e poderiam ser 50, reescreva.

Pergunte-se: "Um engenheiro sênior diria que isso está complicado demais?" Se sim, simplifique.

### 3. Mudanças cirúrgicas

Toque apenas no que for necessário. Limpe apenas a sua própria bagunça.

Ao editar código existente:
- Não "melhore" código, comentários ou formatação adjacentes.
- Não refatore coisas que não estão quebradas.
- Siga o estilo existente, mesmo que você faria diferente.
- Se notar código morto não relacionado, mencione — não apague.

Quando suas mudanças criam órfãos:
- Remova imports/variáveis/funções que suas mudanças tornaram não utilizadas.
- Não remova código morto pré-existente, a menos que solicitado.

O teste: toda linha alterada deve ser rastreável diretamente ao pedido do usuário.

### 4. Execução orientada a objetivos

Defina critérios de sucesso. Itere até verificar.

Transforme tarefas em objetivos verificáveis:
- "Adicionar validação" → "Escrever testes para entradas inválidas, depois fazê-los passar"
- "Corrigir o bug" → "Escrever um teste que reproduz o bug, depois fazê-lo passar"
- "Refatorar X" → "Garantir que os testes passem antes e depois"

Para tarefas com múltiplas etapas, declare um plano breve:

```
1. [Etapa] → verificar: [checagem]
2. [Etapa] → verificar: [checagem]
3. [Etapa] → verificar: [checagem]
```

Critérios de sucesso fortes permitem iterar de forma independente. Critérios fracos ("fazer funcionar") exigem esclarecimentos constantes.

---

Estas diretrizes estão funcionando se: há menos mudanças desnecessárias nos diffs, menos reescritas por complicação excessiva, e perguntas de esclarecimento vêm antes da implementação, não depois dos erros.
