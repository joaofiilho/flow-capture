# CLAUDE.md — FlowCapture (ex-whatsapp-uniform-order-bot)

## Contexto

- **Projeto**: chatbot de WhatsApp (via Cloud API oficial da Meta) para uma empresa fictícia de fardamentos. Coleta especificações de pedidos (peça, tecido, cor, personalização, tamanhos/quantidades, prazo) e encaminha para um humano fechar o orçamento. Projeto pessoal de portfólio. Nome de apresentação: **FlowCapture** (repositório GitHub renomeado de `whatsapp-uniform-order-bot` para `flow-capture` em 23/11/2026).
- **Autor**: iniciante em backend, em transição de carreira (Design Gráfico → TI), aprendendo Node.js/APIs/banco de dados na prática.
- **Stack prevista**: Node.js + Express, PostgreSQL (ou Redis para estado de sessão), WhatsApp Cloud API, Cloudinary (upload de imagem). Deploy (Render/Railway) e Docker entram em fase posterior.
- **Estágio de aprendizado — construir em camadas, nesta ordem**:
  1. Webhook básico ✅ concluído (ver `docs/camada1-webhook-manual.md`)
  2. Máquina de estados da conversa ✅ desenhada (ver `docs/maquina-de-estados.md`)
  3. Botões e listas interativas do WhatsApp ← em andamento (unidade 3: integração com a máquina de estados completa)
  4. Upload de arquivo (logo do cliente)
  5. Persistência em banco de dados
- **Regra de ritmo**: não avançar para a próxima camada sem confirmar com o autor que a anterior foi entendida, não só implementada. Preferir poucos passos bem explicados a muitos passos de uma vez.
- **Idioma**: comentários e explicações em português; nomes de variáveis/funções em inglês (convenção do próprio código).
- **Onde mais o contexto deste projeto vive**: decisões de design, estado atual e histórico de sessões também são mantidos fora deste repositório — no Project "FlowCapture" do claude.ai (`claude/resumo-do-projeto.md`) e na base de conhecimento do Notion ("FlowCapture - Base de Conhecimento", com ADRs e roadmap). Este arquivo **não** é atualizado automaticamente a partir desses lugares — se uma decisão parecer desatualizada ou ausente aqui, perguntar ao autor em vez de assumir que o que está neste arquivo é o mais recente.

## Modelo de colaboração

- Claude Code tem acesso completo a este repositório: pode ler, editar arquivos e rodar comandos (testes, scripts, git) diretamente.
- **Mas**: sempre que um passo exigir ação manual do autor — autenticação (ex.: `gh auth`, credenciais da Meta/WhatsApp Cloud API), instalação de algo fora do escopo do repositório, configuração de serviço externo, variáveis de ambiente sensíveis, ou qualquer decisão de deploy — isso deve ser **informado explicitamente antes**, explicando o que é necessário e por quê, e aguardar confirmação em vez de tentar contornar ou assumir que já está feito.
- Isso vale além das categorias já cobertas por regras de segurança padrão (senhas, push, exclusão permanente etc.): inclui também passos que seriam tecnicamente possíveis de automatizar, mas que o autor prefere executar ou acompanhar diretamente.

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
- Antes de presumir uma regra de negócio do domínio (ex.: como tratar correspondência ambígua entre texto livre e catálogo de peças/tecidos, quando um pedido aciona o Departamento de Artes), checar primeiro `docs/maquina-de-estados.md` e, se necessário, pedir ao autor para confirmar o que já está registrado no Project/Notion. Só perguntar do zero se a regra não estiver resolvida em nenhum lugar — nunca adivinhar.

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

**Pausa obrigatória com confirmação do autor antes de**: editar a lógica central da máquina de estados (`maquinaEstados.js`), alterar o formato de dados trocado entre módulos (sessão em `sessoes.js`, estrutura `{ tipo, texto, opcoes }`), ou mudar de camada do roadmap (ex.: ir de "Camada 3" para "Camada 4"). Dentro de uma mesma camada/unidade já aprovada, os micro-passos mecânicos que decorrem dela seguem direto, sem pausa a cada um.

**Anúncio antes de mudanças grandes**: antes de entregar uma mudança que cobre múltiplos arquivos ao mesmo tempo (ex.: `server.js` + `sessoes.js` + `maquinaEstados.js` juntos), sinalizar antes, em frase curta, o que será coberto e por quê.

Critérios de sucesso fortes permitem iterar de forma independente. Critérios fracos ("fazer funcionar") exigem esclarecimentos constantes.

---

Estas diretrizes estão funcionando se: há menos mudanças desnecessárias nos diffs, menos reescritas por complicação excessiva, e perguntas de esclarecimento vêm antes da implementação, não depois dos erros.
