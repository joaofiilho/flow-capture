require('dotenv').config();
const express = require('express');
const app = express();

const { getSessao, atualizarEstado } = require('./sessoes');
const { processarMensagem } = require('./maquinaEstados');
const { enviarMensagem } = require('./whatsapp');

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

app.post('/webhook', async (req, res) => {
  const entry = req.body.entry?.[0];
  const changes = entry?.changes?.[0];
  const message = changes?.value?.messages?.[0];

  if (!message) {
    // notificação de status (statuses), não é mensagem de cliente — ignora
    return res.sendStatus(200);
  }

  const numero = message.from;
  let entrada;

  if (message.type === 'text') {
    entrada = { tipo: 'texto', valor: message.text.body };
  } else if (message.type === 'interactive' && message.interactive.type === 'button_reply') {
    entrada = { tipo: 'button_reply', valor: message.interactive.button_reply.id };
  } else if (message.type === 'interactive' && message.interactive.type === 'list_reply') {
    entrada = { tipo: 'list_reply', valor: message.interactive.list_reply.id };
  } else {
    console.log('Tipo de mensagem não tratado:', message.type);
    return res.sendStatus(200);
  }

  try {
    const sessao = getSessao(numero);
    console.log(`[${numero}] estado atual: ${sessao.estado} | entrada:`, entrada);

    const resultado = processarMensagem(numero, entrada, sessao);
    await enviarMensagem(numero, resultado.mensagem);
    atualizarEstado(numero, resultado.proximoEstado); // só avança se o envio deu certo

    console.log(`[${numero}] próximo estado: ${resultado.proximoEstado}`);
  } catch (err) {
    console.error(`[${numero}] erro ao processar/enviar:`, err.message);
  }

  // Responde 200 só no fim: no Cloud Run a CPU é estrangulada depois da resposta,
  // então o envio precisa terminar antes. Sempre 200, senão a Meta reenvia o evento.
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});