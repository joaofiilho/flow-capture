# FlowCapture — Guia para Claude Code

Chatbot de WhatsApp (Cloud API oficial da Meta) para uma empresa **fictícia** de fardamentos. Coleta a especificação do pedido (peça, tecido, cor, personalização, logo, tamanhos/quantidades, prazo) e encaminha a um humano, que faz o orçamento. Responder sempre em português do Brasil, em tom profissional e direto.

Este arquivo guarda só o que evita erro. O que o código, o `git log` e os `docs/` já dizem não se repete aqui. Se algo parecer desatualizado, perguntar ao Felix em vez de assumir.

## Estado e roadmap

Camadas, nesta ordem (decisões e histórico: `claude/resumo-do-projeto.md`, `docs/`):

1. Webhook básico — concluída (`docs/camada1-webhook-manual.md`).
2. Máquina de estados — desenhada (`docs/maquina-de-estados.md`, fonte da verdade dos estados e regras de negócio).
3. Botões e listas interativas — em andamento. Já versionados (PR #2): `server.js` (verificação do webhook, leitura de `text`/`button_reply`/`list_reply` e chamada à máquina de estados), `sessoes.js` (sessão em memória por número) e `maquinaEstados.js` (dispatcher + handlers de `Saudacao` e `MenuPrincipal`; estado sem handler lança erro). O bot ainda só loga a resposta: a `enviarMensagem` real não foi conectada. Handlers dos demais estados também pendentes. Conferir com `ls` o que existe antes de presumir.
4. Upload do logo do cliente (Cloudinary) — planejada.
5. Persistência — proposta: PostgreSQL (Cloud SQL), sem Redis. Só entra com a camada; sem Cloud SQL no Terraform até lá.

**Regra de ritmo:** não avançar de camada sem confirmar que o Felix entendeu a anterior, não só que está implementada. Poucos passos bem explicados em vez de muitos de uma vez. Explicar o porquê de cada decisão de arquitetura.

## Colaboração (como o Felix quer trabalhar)

- O Felix prefere **executar pessoalmente** autenticação, `terraform apply`, preenchimento de segredos, configuração de serviços externos (Meta, GCP, GitHub Secrets) e qualquer decisão de deploy. Antes de qualquer passo manual, avisar o que é, por que é necessário, e esperar o ok. Nunca contornar nem presumir que já foi feito.
- Segredos (`WHATSAPP_TOKEN`, `WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, credenciais GCP) nunca entram em código, commit, log, PR ou chat. `.env` fica fora do git.
- **Pausa com confirmação antes de:** editar a lógica central da máquina de estados (`maquinaEstados.js`), mudar o formato de dados entre módulos (sessão em `sessoes.js`, estrutura `{ tipo, texto, opcoes }`), mudar de camada, mexer em `terraform/` ou `.github/workflows/`, e qualquer ação irreversível (apagar dados, push forçado, merge, `terraform apply/destroy`). Dentro de uma unidade já aprovada, os micro-passos mecânicos seguem sem pausa.
- Mudança que toca vários arquivos ao mesmo tempo (ex.: `server.js` + `sessoes.js` + `maquinaEstados.js`): avisar em uma frase o que será coberto e por quê, antes.
- Regra de negócio do domínio (correspondência ambígua entre texto livre e catálogo, quando o Departamento de Artes entra): checar `docs/maquina-de-estados.md` primeiro; se não estiver resolvida, perguntar. Nunca adivinhar.
- Contexto fora do repositório (Project "FlowCapture" no claude.ai e Notion "FlowCapture - Base de Conhecimento") não sincroniza sozinho com este arquivo.

## Princípios de código

1. **Pensar antes de codar:** declarar suposições, apresentar alternativas com prós e contras, dizer quando existe caminho mais simples, parar e perguntar diante de dúvida.
2. **Simplicidade:** o mínimo que resolve. Sem funcionalidade, abstração, configuração ou tratamento de erro para cenário que não existe.
3. **Mudanças cirúrgicas:** tocar só o necessário, seguir o estilo existente, remover só o que a própria mudança deixou órfão. Código morto antigo só se sinaliza.
4. **Critério de sucesso verificável:** transformar a tarefa em algo checável (teste que reproduz o bug, depois passa). Em tarefa com várias etapas, declarar um plano curto com a verificação de cada passo.

## Comandos e convenções

- Node 20, Express 5, CommonJS. Instalar: `npm ci`. Rodar: `node server.js` (porta 3000; `.env` com as variáveis acima via `dotenv`).
- `npm test` ainda é um placeholder que falha. A máquina de estados (`maquinaEstados.js`) já está versionada e é a primeira candidata a teste automático (`node --test`): transições e validação contra o catálogo. Não avançar na lógica central sem teste.
- Comentários e explicações em português; nomes de variáveis e funções em inglês.
- Mensagens ao cliente e fluxos seguem os tipos da WhatsApp Cloud API (texto, botões, listas). O webhook responde 200 rápido; processamento pesado não bloqueia a resposta.
- O bot **nunca informa preço, parcelas ou prazo de produção**: o orçamento é do humano.

## Git, PR e deploy

- Branch própria e PR para `main`; nunca push direto. Commits por mudança lógica, primeira linha com até ~60 caracteres, detalhes no corpo. O Felix revisa e faz o merge.
- **Push/merge na `main` dispara `deploy.yml`** (build Docker, Artifact Registry, Cloud Run, via Workload Identity Federation). Tratar todo merge como deploy. O Dockerfile copia os `.js` listados no `COPY` (hoje `server.js sessoes.js maquinaEstados.js`): **ao criar módulos novos, atualizar o `COPY` na mesma PR**, senão a imagem sobe quebrada.
- Infra em `terraform/` (Cloud Run, Artifact Registry, Secret Manager, WIF). Os passos manuais estão em `terraform/README.md` (projeto GCP, `terraform apply`, valores dos segredos, secrets do GitHub, webhook na Meta); o deploy só funciona depois deles. Nunca rodar `terraform apply` nem `gcloud` mutável por conta própria.

## Integração futura com o OrdemFlow (proposta, não implementada)

OrdemFlow (repo `joaofiilho/trama-hub`) é outro sistema do Felix, **em produção com cliente real**. A proposta é o FlowCapture enviar o pedido coletado a um endpoint que cria um **rascunho** de orçamento (nunca um orçamento final), com token de serviço. Desenho em `ordemflow/desenho-endpoint-rascunhos.md` (arquivos do Project). Isto muda o escopo atual "sem cálculo de orçamento" apenas no envio do rascunho. Regras: este repositório nunca altera o `trama-hub`; usar só a empresa de demonstração, nunca dados de produção; o código do lado do OrdemFlow é escrito e aplicado pelo Felix.

## Onde achar o resto

`docs/maquina-de-estados.md` (estados, regras), `docs/camada1-webhook-manual.md`, `docs/ponte-sandbox-github-manual.md`, `terraform/README.md` (infra e passos manuais), `claude/resumo-do-projeto.md` (decisões e histórico), `git log`.
