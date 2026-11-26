## Convenção de nomenclatura de chats (sugerida por João, 23/11/2026)

- **Tags de etapa**: usar um prefixo consistente no nome do chat para diferenciar o tipo de trabalho — ex. `[ARQ]` (arquitetura/planejamento), `[DEV]` (código/mão na massa), `[BUG]` (depuração). Alternativa em texto: `Planejamento:` / `Código:`.
- **Documento mestre ao concluir**: ao fechar um chat marcado com `✅`, criar um resumo técnico das decisões daquela sessão e salvá-lo na base de conhecimento do Project (este documento ou um novo, conforme o escopo), para que o próximo chat já herde o contexto atualizado — já é a prática seguida neste resumo e será mantida de forma mais sistemática a partir de agora.

# FlowCapture (ex-whatsapp-uniform-order-bot) — Resumo do projeto

> Nome de apresentação/portfólio: **FlowCapture**, decidido em 23/11/2026. Repositório remoto no GitHub renomeado para `flow-capture` em 23/11/2026 (rename executado pelo próprio usuário). Os manuais de camadas já concluídas (`docs/camada1-webhook-manual.md`, `docs/ponte-sandbox-github-manual.md`) mantêm o nome antigo (`whatsapp-uniform-order-bot`) nos comandos/caminhos, pois documentam o que foi executado de fato na época.

Projeto pessoal de portfólio de João Felix (Designer Gráfico em transição para TI). Chatbot de WhatsApp para uma empresa fictícia de fardamentos: coleta especificações de pedidos e encaminha para um humano fechar o orçamento.

## Workflow de sessões (importante para continuidade)

**Um chat novo a cada nova camada** do roadmap de aprendizado (ver "Camadas de aprendizado" abaixo). Como este resumo e os documentos do projeto (`docs/maquina-de-estados.md`) ficam salvos neste Project, qualquer chat novo aberto aqui já tem o contexto necessário para continuar — não é preciso repetir tudo do zero.

Dentro de uma camada mais longa (caso da Camada 3), a divisão em chats novos segue a **unidade de trabalho técnica**, não o nome de cada estado da máquina — porque vários estados reaproveitam a mesma explicação de interface (lista/botão) ou são só texto livre sem novidade técnica. Para a Camada 3, as unidades combinadas são:
1. Payload de botão/lista + função de envio (`enviarMensagem`). ✅ Concluída.
2. Leitura do `POST /webhook`: identificar `button_reply` vs `list_reply` e extrair o `id`. ✅ Concluída em 21/10/2026.
3. Integração com a máquina de estados completa: decidir o próximo estado e a próxima mensagem a partir do estado atual + `id` recebido. ✅ Núcleo concluído em 21/10/2026 (ver detalhe abaixo); replicação dos handlers restantes ← próximo passo.
4. Validação de texto livre contra catálogo (pode se fundir com a Camada 5 — banco de dados — quando chegar lá).

**Decisão confirmada (21/10/2026)**: João vai continuar as sessões técnicas por aqui (claude.ai, dentro deste Project), e não migrar para o Claude Code no VS Code. O `CLAUDE.md` do repositório deixa de ser uma pendência de atualização — ele só teria relevância se o Claude Code fosse usado.

## Modelo de colaboração (confirmado)

Para qualquer etapa que envolva **código, mão na massa, ou conexão com software/serviços externos** (ex.: GitHub, WhatsApp Cloud API, banco de dados), João prefere ser quem executa pessoalmente os comandos e escreve o código — na própria máquina (Linux, com Terminal, Claude Code e VS Code já instalados; testes rodados também pelo terminal integrado do VS Code). O papel do Claude nessas etapas é explicar, desenhar a solução e fornecer o código/comandos exatos, mas não executar diretamente. Explicações, planejamento, demonstrações conceituais e documentação de design (como o `docs/maquina-de-estados.md`) continuam podendo ser feitas pelo Claude normalmente — a regra vale para a execução real do trabalho (rodar comandos, mexer em serviços externos).

## Regras de trabalho adotadas neste Project (calibradas a partir do template genérico de João, 23/11/2026)

1. **Anúncio antes de entregar código grande**: como quem executa é o João (ver "Modelo de colaboração" acima), não há subagentes do Claude Code para anunciar na maior parte do fluxo. Equivalente adotado aqui: antes de entregar um bloco de código que cobre **múltiplos handlers ou múltiplos arquivos de uma vez** (ex.: vários handlers da máquina de estados na mesma resposta, ou `server.js` + `sessoes.js` + `maquinaEstados.js` juntos), sinalizar antes, em frase curta, o que será coberto e por quê. Gatilho sob demanda ("agentes") só é relevante se o Agent tool for de fato usado neste chat.
2. **Respostas diretas ao ponto**: sem preâmbulo, sem repetir o pedido, sem fechamento redundante; profundidade técnica não significa alongar texto. Já coincide com as preferências gerais já salvas (aprofundar com calma, por etapas, sem genérico).
3. **AskUserQuestion em pontos de decisão com alternativas nomeáveis**: usar sempre que houver escolha discreta (ex.: ordem de implementação dos handlers restantes — linear pelo diagrama vs. cobrir primeiro os fins de linha simples como `ConsultaStatus`/`FalarAtendente` antes do drill-down complexo de `TipoPeca`/`Tecido`). Prosa livre para perguntas abertas.

## Decisões de escopo (MVP)

- **Objetivo**: coletar especificações e encaminhar para um humano — sem cálculo automático de orçamento nesta versão.
- **Fluxo de entrada**: híbrido — botões/listas para campos estruturados + texto livre para observações, detalhes, e (a partir da Camada 3) também para modelos/tecidos específicos validados contra catálogo.
- **Upload**: cliente envia imagem (logo/referência) pelo próprio WhatsApp.
- **Testes**: com número pessoal, via WhatsApp Cloud API oficial da Meta (modo sandbox/teste — não bibliotecas não-oficiais como Baileys, por risco de ban e por não ensinar a tecnologia real de produção).

## Máquina de estados (desenhada antes do código, revisada na Camada 3)

Formalizada em `docs/maquina-de-estados.md` no repositório e neste Project, como diagrama Mermaid. Principais mudanças feitas na Camada 3, motivadas pelo catálogo real do negócio fictício ser grande (50+ modelos de peça, até 150 tecidos/malhas, 5 opções de personalização):

- **`MenuPrincipal`** (novo, logo após `Saudacao`): o cliente escolhe entre fazer pedido / consultar status / falar com vendedor-financeiro. O fluxo de coleta original vira só um dos três ramos.
- **Drill-down híbrido** em `TipoPeca` e `Tecido`: cada um virou duas perguntas — lista de categorias (até 10 itens) seguida de texto livre validado contra o catálogo real no backend (`ModeloPeca`, `ModeloTecido`). Evita estourar o limite de 10 linhas por lista da Meta.
- **`Personalizacao`** passou de botões (3 opções) para lista (5 opções: Bordado, Silk, Sublimação, DTF, Sem personalização).
- **Regra do Departamento de Artes**: imagens de personalização vêm da internet em quase todos os casos, em formatos que normalmente não atendem às exigências do processo — a verificação/ajuste é responsabilidade do Departamento de Artes, não do bot. Isso não virou um estado novo; afeta o texto do bot em `UploadImagem` e o roteamento em `Encaminhado` (que passa a notificar também o Departamento de Artes quando há imagem).

Pontos de ramificação (não é um fluxo 100% linear) — ver detalhe completo no `docs/maquina-de-estados.md`:
- `Personalizacao` → `UploadImagem` só se o cliente escolher bordado/silk/sublimação/DTF; se "sem personalização", pula direto para `TamanhosQuantidades`.
- `ResumoConfirmacao` → se o cliente aponta erro, vai para `CorrecaoCampo`, que pergunta qual campo corrigir e volta especificamente para aquela etapa — **decisão confirmada**: não reinicia a coleta do zero.

## Camadas de aprendizado (ordem de construção)

1. **Webhook básico** ← concluída em 19/10/2026 (ver `docs/camada1-webhook-manual.md`).
2. **Máquina de estados da conversa** ← concluída, revisada na Camada 3 (ver acima e `docs/maquina-de-estados.md`).
3. **Botões e listas interativas do WhatsApp** ← em andamento.
   - Unidade 1 (payload de botão/lista + `enviarMensagem`) ✅ concluída.
   - Unidade 2 (leitura do `POST /webhook` — `button_reply` vs `list_reply`) ✅ concluída em 21/10/2026, commit `d1bf221`.
   - Unidade 3 (integração com a máquina de estados completa) ← em andamento, núcleo concluído em 21/10/2026 (ver seção dedicada abaixo). Ainda falta: handlers dos demais estados, `enviarMensagem` real adaptada ao novo formato, e decidir ordem de implementação dos handlers restantes.
4. Upload de arquivo (logo do cliente)
5. Persistência em banco de dados

Regra de ritmo: não avançar de camada (ou de unidade técnica, dentro de uma camada) sem confirmar que a anterior foi entendida, não só implementada.

## Stack

Node.js + Express, PostgreSQL (ou Redis para estado de sessão), WhatsApp Cloud API, Cloudinary (upload). Docker e deploy (Render/Railway) entram em fase posterior.

## Onde o projeto vive

- **Notion** — base de conhecimento dedicada: **FlowCapture - Base de Conhecimento** (criada em 23/11/2026, mesmo padrão de ContábilFlow e TramaHub — decisões/domínio/roadmap curados, não substitui código). Entrada antiga em "Projetos (Portfólio)" dentro do Dashboard de Metas também existe: [whatsapp-uniform-order-bot](https://app.notion.com/p/3fefd0cd6e1881fc9f7fccd4c11dee01?pvs=204) *(título ainda não atualizado para FlowCapture — a critério do usuário)*.
- **GitHub** — repositório remoto: `github.com/joaofiilho/flow-capture` (branch `main`, renomeado de `whatsapp-uniform-order-bot` em 23/11/2026). Histórico: 5 commits em 19/10/2026 (Camada 1 + máquina de estados) + commit `d1bf221` em 21/10/2026 (Camada 3, unidade 2 — também trouxe `package.json`/`package-lock.json` para o controle de versão pela primeira vez). Unidade 3 (sessoes.js, maquinaEstados.js, mudanças no server.js) ainda não commitada até o fim da sessão de 21/10/2026.
- **Código** — repositório git clonado localmente na máquina Linux do João, com `origin` apontando para o GitHub acima:
  - `CLAUDE.md` — contexto + diretrizes de desenvolvimento escrito para uso com Claude Code; não será mantido atualizado, já que João decidiu não usar o Claude Code neste projeto
  - `.gitignore` — ignora `node_modules/` e `.env`
  - `package.json` / `package-lock.json` — versionados a partir do commit `d1bf221`
  - `docs/maquina-de-estados.md` — fluxograma da máquina de estados (Mermaid), mantido também aqui no Project
  - `server.js` — servidor Express com rotas `GET`/`POST /webhook`: verificação (Camada 1), recebimento de mensagens com diferenciação `text` / `button_reply` / `list_reply` (Camada 3, unidades 1-2), e agora (unidade 3) chamando `processarMensagem` e atualizando a sessão a cada mensagem recebida
  - `sessoes.js` — novo (Camada 3, unidade 3): armazenamento de sessão em memória (objeto indexado por número de telefone), com `getSessao` (cria sessão nova em `Saudacao` se não existir) e `atualizarEstado`
  - `maquinaEstados.js` — novo (Camada 3, unidade 3): dispatcher `processarMensagem` + um handler por estado (padrão "Opção B" — função isolada por estado, decide próximo estado e monta a mensagem). Handlers implementados até agora: `Saudacao`, `MenuPrincipal` (com guarda contra entrada inválida). Lança erro explícito se o estado atual não tem handler implementado — proteção intencional.

## Progresso de aprendizado em Git (sessão de 19/10/2026)

Praticado na prática, com commits reais no repositório:
- `git init`, renomear branch para `main`
- Diferença entre as 3 zonas: diretório de trabalho → staging (`git add`) → commit (`git commit`)
- `git status` para ver o estado; `git diff` (working dir vs. staging) vs. `git diff --cached` (staging vs. último commit)
- Diferença entre arquivo "modified" (já existia) e "untracked" (novo pro Git)
- Corrigir é commitar a correção por cima, não reescrever o histórico
- **Ponte sandbox → GitHub → máquina local**: o sandbox não tinha autenticação válida do GitHub (`gh auth status` falhou), então o repositório foi exportado como `git bundle` (arquivo portátil com todo o histórico), enviado para o João, clonado por ele localmente (`git clone arquivo.bundle pasta`), e então conectado ao GitHub já criado por ele (`git remote set-url origin <url>` + `git push -u origin main`) — tudo executado pelo próprio João, autenticando com um Personal Access Token.

Histórico do repo (até 19/10/2026): 5 commits, já no GitHub e na máquina local do João.

## Camada 3, unidade 2 — o que foi feito (21/10/2026)

- `POST /webhook` passou a diferenciar três formatos de mensagem recebida, usando `message.type`:
  - `'text'` → texto livre (já existia desde a Camada 1), lido em `message.text.body`.
  - `'interactive'` com `interactive.type === 'button_reply'` → clique de botão, `id` em `interactive.button_reply.id`.
  - `'interactive'` com `interactive.type === 'list_reply'` → seleção de lista, `id` em `interactive.list_reply.id`.
- Uso de optional chaining (`?.`) em toda a leitura do payload (`entry?.[0]`, `changes?.[0]`, `messages?.[0]`), porque nem toda chamada ao webhook é mensagem de cliente (ex.: notificações de status `statuses` têm estrutura diferente e sem `messages`) — sem isso o servidor quebraria ao tentar ler uma propriedade inexistente.
- Testado sem precisar clicar de verdade no WhatsApp: simulação via `curl` local (`http://localhost:3000/webhook`) com três payloads de teste (texto, botão, lista), rodando `node server.js` num terminal e o `curl` noutro (ou direto no terminal integrado do VS Code) — todos os três casos passaram.
- Commit `d1bf221`: "Camada 3 unidade 2: identificar button_reply e list_reply no POST /webhook" (incluiu também `package.json`/`package-lock.json`, que ainda não estavam versionados).

## Camada 3, unidade 3 — o que foi feito (21/10/2026)

**Decisão de design confirmada**: "Opção B" — cada estado da máquina tem sua própria função handler (assinatura `handler(entrada, sessao) → { proximoEstado, mensagem }`), em vez de uma tabela de transições declarativa única. Critério: mais verboso, mas cada estado fica isolado e testável um de cada vez, combinando com o ritmo de aprendizado já seguido no projeto (testar cada peça isoladamente antes de integrar).

- **`sessoes.js`** (novo): sessão em memória do processo Node (objeto comum, não banco de dados — banco só entra na Camada 5), indexada pelo número de telefone do cliente (`message.from`). `getSessao(numero)` cria sessão nova (`estado: 'Saudacao'`, `dados: {}`) se o número ainda não existe; `atualizarEstado(numero, novoEstado)` avança o estado.
  - **Limitação conhecida e aceita**: se o servidor reiniciar, todas as sessões em andamento são perdidas (clientes voltam para `Saudacao`). Trade-off aceito por não ter persistência ainda.
- **`maquinaEstados.js`** (novo): dispatcher `processarMensagem(numero, entrada, sessao)` que escolhe o handler pelo `sessao.estado` e lança erro explícito (`Nenhum handler implementado para o estado: X`) se não houver handler — proteção intencional contra estado desconhecido, em vez de falha silenciosa.
  - Handlers implementados até agora: `handlerSaudacao` (aceita qualquer texto como "nome e empresa", vai para `MenuPrincipal`, monta mensagem de lista com 3 opções) e `handlerMenuPrincipal` (mapeia `fazer_pedido`/`consultar_status`/`falar_atendente` para os próximos estados; se a entrada não bater com nenhuma opção conhecida, permanece em `MenuPrincipal` e pede para escolher da lista — guarda defensiva, não um estado novo).
  - Os três próximos estados (`TipoPeca`, `ConsultaStatus`, `FalarAtendente`) ainda retornam mensagem placeholder — ainda não têm handler próprio.
- **`server.js`**: `POST /webhook` passou a, após identificar `tipo`/`valor` da mensagem (unidade 2), buscar a sessão do número com `getSessao`, chamar `processarMensagem`, e então `atualizarEstado` com o `proximoEstado` retornado. A mensagem de resposta (`resultado.mensagem`) está sendo só logada no console por enquanto — **`enviarMensagem` real, adaptada ao formato `{ tipo, texto, opcoes }` que a máquina de estados produz, ainda não foi conectada** (ela existe desde a unidade 1, mas no formato antigo; juntar os dois formatos é um adaptador pequeno, deixado como próximo passo separado para não misturar "decisão certa" com "envio formatado certo" no mesmo teste).

**Processo de teste seguido** (documentado para repetição em casos futuros):
1. Testes isolados dos dois módulos novos via `node -e "..."` no terminal — sem precisar do servidor rodando, já que são módulos Node comuns sem rota HTTP. Cobriu: fluxo feliz `Saudacao → MenuPrincipal`, fluxo feliz `MenuPrincipal → TipoPeca`, entrada inválida em `MenuPrincipal` (permanece no estado), e estado sem handler (erro esperado).
   - **Ressalva entendida**: cada `node -e` é um processo Node isolado, então a sessão não persiste de um comando para o outro de verdade — os testes que simulavam "já estar em MenuPrincipal" precisaram forçar isso manualmente (`atualizarEstado` explícito no próprio comando) porque o processo anterior já tinha encerrado e perdido os dados em memória (confirmado na prática: o campo `dados` apareceu vazio no teste seguinte, mesmo repetindo o mesmo número).
2. Teste de integração real: `node server.js` rodando (processo único, vivo) + dois `curl` sequenciais simulando duas mensagens do mesmo número (texto → depois list_reply). Confirmou que a sessão persiste de verdade entre duas chamadas HTTP separadas no mesmo processo — o segundo `curl` chegou já com `estado atual: MenuPrincipal` sem precisar de nenhuma simulação manual, provando que a memória em processo está funcionando fim a fim.

**Ainda não commitado** no Git até o fim desta sessão (21/10/2026) — os três arquivos (`server.js` modificado, `sessoes.js` e `maquinaEstados.js` novos) ficaram validados localmente, mas o commit em si não foi executado/registrado nesta conversa.

## Próximo passo combinado

Continuar a Camada 3, unidade 3, em chat novo dentro deste mesmo Project, com João implementando na sua máquina local. Pendências especificamente identificadas ao final desta sessão (21/10/2026):
1. Commitar o trabalho desta sessão (`sessoes.js`, `maquinaEstados.js`, `server.js` atualizado).
2. Implementar os handlers dos estados restantes do diagrama (`TipoPeca`, `ModeloPeca`, `TecidoCategoria`, `ModeloTecido`, `Cor`, `Personalizacao`, `UploadImagem`, `TamanhosQuantidades`, `Prazo`, `ResumoConfirmacao`, `CorrecaoCampo`, `Encaminhado`, `ConsultaStatus`, `FalarAtendente`), seguindo o mesmo padrão (função isolada por estado) — decisão em aberto: seguir a ordem linear do diagrama vs. cobrir primeiro os "fins de linha" simples (`ConsultaStatus`, `FalarAtendente`) antes da parte mais complexa (drill-down híbrido de `TipoPeca`/`Tecido`).
3. Criar/adaptar `enviarMensagem` para o formato `{ tipo, texto, opcoes }` produzido pela máquina de estados, e conectar de fato no `server.js` (hoje a mensagem de resposta só é logada no console, o bot ainda não responde nada de verdade no WhatsApp).
