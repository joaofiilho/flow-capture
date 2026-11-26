# Camada 1 — Webhook básico: manual de aprendizado

Este documento registra, passo a passo e com explicação do *porquê*, tudo o que foi feito na Camada 1 do roadmap (webhook básico) — **concluída em 19/10/2026**. A ideia é que ele sirva para revisão: não só "o que foi feito", mas "o que cada peça faz e por que ela é necessária".

Contexto: a Camada 2 (máquina de estados, ver `docs/maquina-de-estados.md`) já estava concluída antes desta etapa. A Camada 1 ficou pendente desde o início do projeto e foi retomada agora, com o repositório já clonado localmente e sincronizado com o GitHub.

---

## 1. O que é, de fato, um "webhook" aqui

Um webhook é só um endereço (URL) do seu próprio servidor que **outro sistema** (no caso, o WhatsApp/Meta) chama automaticamente quando algo acontece — nesse caso, quando alguém manda uma mensagem para o número de teste. Diferente de uma API que você chama, aqui é a Meta quem "liga" para o seu código.

Isso implica duas necessidades práticas:
1. Seu servidor precisa ter duas rotas: uma para a Meta **verificar** que o endpoint é seu (feito uma única vez, na configuração), e outra para **receber as mensagens** de fato (chamada a cada mensagem nova).
2. Como seu servidor roda na sua máquina local (`localhost`), ele não tem endereço público — por isso é preciso um túnel (ngrok) para expor temporariamente essa porta local na internet.

---

## 2. Configuração do lado da Meta (developers.facebook.com)

### 2.1. Conta de desenvolvedor
Criada em developers.facebook.com, vinculada à conta pessoal do Facebook.

### 2.2. Criação do App
- Tipo de app: **Business**.
- Nome: `uniform-order-bot`.
- Caso de uso selecionado: **"Conectar-se com clientes pelo WhatsApp"**.

### 2.3. Portfólio empresarial — bloqueio temporário
Ao tentar criar o Portfólio Empresarial (exigido para o caso de uso do WhatsApp), a Meta recusou com a mensagem:

> "Conta do Facebook muito nova para criar uma empresa. Tente novamente em uma hora."

**Por que isso acontece**: é uma trava de segurança da Meta contra criação em massa de contas comerciais fraudulentas/spam — contas pessoais muito recentes ficam temporariamente impedidas de criar portfólios. Não é um erro de configuração nem algo que se possa contornar; é só esperar o prazo.

O bloqueio liberou após ~45min (por volta das 21h00), e o portfólio **"Joao Felix Dev"** foi criado com sucesso. A verificação completa do portfólio (envio de documentos) foi adiada ("Verificar mais tarde") — só é obrigatória para publicação pública do app ou acesso a dados de terceiros, nenhum dos dois necessário nesta fase de teste.

### 2.4. Produto WhatsApp e número de teste
Com o portfólio criado, o produto WhatsApp foi adicionado ao app. Na tela "Etapa 1. Experimente":
- **Número de teste** gratuito gerado pela Meta: `+1 (555) 200-0777`.
- **Phone Number ID**: `134120525854718`.
- **ID da conta do WhatsApp Business (WABA)**: `960545799985095`.
- **Token de acesso temporário** (válido por 24h) gerado através do fluxo "Gerar token", que pediu para conectar a conta pessoal do Facebook ao app e escolher o escopo de acesso — optamos por **"Aceitar apenas as Contas do WhatsApp atuais"** (escopo mínimo necessário, em vez de incluir contas futuras).
- Número pessoal (`+55 85 99179-3266`) selecionado como destinatário dentro do próprio fluxo guiado da Meta (não foi necessário um passo de verificação por código separado nesta versão da interface).
- Teste de envio feito pela própria interface da Meta (botão "Enviar mensagem", com um template pronto "Confirmação de pedido") — mensagem recebida com sucesso no WhatsApp, confirmando que a API básica de envio funciona antes de qualquer código nosso.

---

## 3. Ambiente local

### 3.1. ngrok
Instalado via `apt` (repositório oficial do ngrok) e autenticado com o token pessoal da conta:

```bash
curl -sSL https://ngrok-agent.s3.amazonaws.com/ngrok.asc \
  | sudo tee /etc/apt/trusted.gpg.d/ngrok.asc >/dev/null \
  && echo "deb https://ngrok-agent.s3.amazonaws.com bookworm main" \
  | sudo tee /etc/apt/sources.list.d/ngrok.list \
  && sudo apt update \
  && sudo apt install ngrok

ngrok config add-authtoken SEU_TOKEN_AQUI
```

**Por que o ngrok existe aqui**: a Meta precisa de uma URL pública (HTTPS) para chamar seu webhook. Como o servidor roda em `localhost:3000`, o ngrok cria um túnel que expõe essa porta com uma URL pública temporária (ex. `https://stoneware-trimester-kudos.ngrok-free.dev`), sem precisar fazer deploy em nenhum serviço de nuvem nesta fase de teste.

**Painel de inspeção útil**: o ngrok expõe uma interface web local em `http://127.0.0.1:4040`, que lista em tempo real todas as requisições que passaram pelo túnel (método, status, corpo) — mais confiável para depuração do que ficar só olhando o terminal, que às vezes não atualiza visualmente.

### 3.2. Projeto Node/Express
Dentro da pasta do repositório já clonado:

```bash
npm init -y
npm install express dotenv
```

- `npm init -y` cria o `package.json` (identidade do projeto Node, com as dependências listadas).
- `express`: framework que simplifica a criação de rotas HTTP (`GET`, `POST` etc.).
- `dotenv`: permite carregar variáveis sensíveis (tokens, IDs) de um arquivo `.env`, mantendo-as fora do código-fonte e do Git.

### 3.3. Arquivo `.env`
Criado (fora do controle de versão, já ignorado pelo `.gitignore` existente), preenchido com os valores reais obtidos na seção 2.4:

```
WHATSAPP_TOKEN=<token temporário gerado na Meta>
WHATSAPP_PHONE_NUMBER_ID=134120525854718
WEBHOOK_VERIFY_TOKEN=meu-codigo-secreto
PORT=3000
```

- `WEBHOOK_VERIFY_TOKEN`: **não vem da Meta** — é uma "senha" inventada pelo próprio desenvolvedor. A Meta pede esse mesmo valor de volta no momento da verificação do webhook (seção 3.4), como forma de confirmar que quem está configurando o webhook é realmente o dono do servidor.
- `PORT`: porta local onde o Express escuta (3000, por convenção).

**Nota de segurança prática**: durante a depuração (seção 5), o token chegou a ser colado em texto puro numa mensagem de chat. Como é um token temporário de 24h e de escopo de teste, o risco é baixo, mas o hábito correto é sempre referenciar o token através da variável de ambiente (`$WHATSAPP_TOKEN`) em vez de colá-lo por extenso, mesmo em comandos de teste.

### 3.4. `server.js` — o servidor em si

```js
require('dotenv').config();
const express = require('express');
const app = express();

app.use(express.json());

const VERIFY_TOKEN = process.env.WEBHOOK_VERIFY_TOKEN;

// Rota 1: verificação do webhook (a Meta chama essa só uma vez, ao configurar)
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook verificado com sucesso!');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// Rota 2: recebimento de mensagens (a Meta chama essa toda vez que alguém manda mensagem)
app.post('/webhook', (req, res) => {
  console.log('Mensagem recebida:', JSON.stringify(req.body, null, 2));
  res.sendStatus(200); // sempre responder 200 rápido, senão a Meta reenvia
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
```

**Explicação rota por rota**:

- **`GET /webhook`**: usada **uma única vez**, no momento em que você cadastra a URL do webhook no painel da Meta. A Meta manda três parâmetros na URL (`hub.mode`, `hub.verify_token`, `hub.challenge`). Se o `hub.verify_token` recebido bater com o `WEBHOOK_VERIFY_TOKEN` do seu `.env`, o servidor responde devolvendo o `hub.challenge` — isso prova para a Meta que você é o dono do endpoint. Se não bater, responde `403` (proibido).
- **`POST /webhook`**: chamada **toda vez** que alguém manda uma mensagem para o número de teste. Por enquanto, só imprime o conteúdo recebido no console (`req.body`) e responde `200` imediatamente — é importante responder rápido, porque se a Meta não receber um `200` em tempo hábil, ela reenvia a mesma notificação.
- Note que, nesta fase, o bot **não responde nada de volta** pelo WhatsApp ainda — isso vem depois, numa chamada separada à API de envio de mensagens (usando `WHATSAPP_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID`). Por ora, o objetivo da Camada 1 é só provar que a Meta consegue "falar" com o seu servidor.

---

## 4. Configurando o webhook no painel da Meta

Com `node server.js` e `ngrok http 3000` rodando simultaneamente (em dois terminais separados), a URL pública gerada pelo ngrok foi cadastrada em **Casos de uso → Conectar no WhatsApp → Ferramentas → Configurar webhooks**:

- **URL de callback**: `https://stoneware-trimester-kudos.ngrok-free.dev/webhook`
- **Verificar token**: o valor do `WEBHOOK_VERIFY_TOKEN` do `.env`

Ao clicar em "Verificar e salvar", a Meta chamou a rota `GET /webhook`, e o terminal confirmou: `Webhook verificado com sucesso!`.

**Passo adicional essencial**: além de configurar a URL, é preciso **assinar (subscribe) o campo `messages`** na lista "Campos do webhook" — uma tabela extensa com dezenas de campos (account_alerts, business_capability_update etc.), onde só `messages` precisa ser ativado para o nosso caso. Sem isso, a Meta nunca notifica o servidor quando chega uma mensagem nova.

---

## 5. Problema encontrado: webhook configurado, mas nada chegava

Mesmo com a URL e o token salvos e o campo `messages` assinado, o primeiro teste real (mensagem de WhatsApp enviada para o número de teste) não gerou nenhuma requisição no ngrok nem no `server.js` — apesar do próprio painel da Meta mostrar, no log interno "Verifique webhooks de teste", que o evento tinha sido registrado.

**Diagnóstico**: usando a API Graph diretamente, foi possível listar quais apps estavam de fato inscritos para receber webhooks daquela conta de teste (WABA):

```bash
cd ~/whatsapp-uniform-order-bot
export $(grep WHATSAPP_TOKEN .env)
curl -X GET "https://graph.facebook.com/v21.0/960545799985095/subscribed_apps" -H "Authorization: Bearer $WHATSAPP_TOKEN"
```

A resposta revelou que o único app inscrito era um app interno da própria Meta (`"WA DevX Webhook Events 1P App"`), usado apenas para alimentar o painel de debug dela — **o app `uniform-order-bot` nunca tinha sido inscrito de fato**, mesmo com a URL/token configurados na interface.

**Causa raiz**: configurar a URL/token do webhook na interface do app e assinar o campo `messages` não é o mesmo que inscrever o app para aquela conta WhatsApp Business (WABA) específica — são duas vinculações distintas, e a segunda não aconteceu automaticamente nesse fluxo da Meta.

**Solução**: inscrever o app manualmente via API, usando o mesmo token (que já tinha permissão suficiente, confirmado pelo `GET` anterior ter funcionado):

```bash
curl -X POST "https://graph.facebook.com/v21.0/960545799985095/subscribed_apps" -H "Authorization: Bearer $WHATSAPP_TOKEN"
```

Resposta: `{"success":true}`.

**Detalhe técnico à parte**: as primeiras tentativas desse comando falharam por colagem manual do token quebrar a string (terminal inserindo espaços/quebras de linha em tokens muito longos). A solução foi carregar o token direto do `.env` para uma variável de ambiente (`export $(grep WHATSAPP_TOKEN .env)`) e referenciá-la como `$WHATSAPP_TOKEN` no comando, evitando copiar/colar o valor inteiro à mão.

---

## 6. Teste final — sucesso confirmado

Após a inscrição manual, uma nova mensagem de WhatsApp ("Teste 2") foi enviada para o número de teste. Resultado:

- **ngrok**: `POST /webhook` → `200 OK`.
- **`server.js`**: imprimiu o JSON completo da mensagem recebida, incluindo o número do remetente, nome do contato, texto da mensagem e timestamp.

Isso comprova o fluxo de ponta a ponta: WhatsApp pessoal → API da Meta → túnel ngrok → servidor Express local.

---

## 7. Resumo do que a Camada 1 entregou

1. App Meta criado e configurado (`uniform-order-bot`), com número de teste, Phone Number ID, WABA ID e token de acesso.
2. Ambiente local pronto: ngrok instalado/autenticado, projeto Node/Express com `server.js` funcional.
3. Webhook configurado na Meta (URL + token de verificação) e campo `messages` assinado.
4. App inscrito corretamente na conta WhatsApp Business via chamada direta à API (`/subscribed_apps`) — o passo que faltava e não acontece automaticamente pela interface.
5. Mensagem real do WhatsApp recebida e capturada pelo servidor local, confirmando o funcionamento ponta a ponta.

Próximo passo do roadmap: **Camada 3 — botões e listas interativas do WhatsApp**.
