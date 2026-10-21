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
  const entry = req.body.entry?.[0];
  const changes = entry?.changes?.[0];
  const message = changes?.value?.messages?.[0];

  if (message) {
    if (message.type === 'text') {
      console.log('Texto livre recebido:', message.text.body);

    } else if (message.type === 'interactive') {
      const interactive = message.interactive;

      if (interactive.type === 'button_reply') {
        const id = interactive.button_reply.id;
        console.log('Botão clicado, id:', id);

      } else if (interactive.type === 'list_reply') {
        const id = interactive.list_reply.id;
        console.log('Item de lista escolhido, id:', id);
      }
    }
  }

  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
