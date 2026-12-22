require('dotenv').config();
const express = require('express');
const app = express();

const { getSessao, atualizarEstado } = require('./sessoes');
const { processarMensagem } = require('./maquinaEstados');

app.use(express.json());

const VERIFY_TOKEN = process.env.WEBHOOK_VERIFY_TOKEN;

app.get('/webhook', (req, res) => {
  // ... (sem mudança, igual Camada 1)
});

app.post('/webhook', (req, res) => {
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

  const sessao = getSessao(numero);
  console.log(`[${numero}] estado atual: ${sessao.estado} | entrada:`, entrada);

  const resultado = processarMensagem(numero, entrada, sessao);
  atualizarEstado(numero, resultado.proximoEstado);

  console.log(`[${numero}] próximo estado: ${resultado.proximoEstado}`);
  console.log(`[${numero}] mensagem a enviar:`, resultado.mensagem);

  // TODO: chamar enviarMensagem() de verdade aqui, adaptada ao formato { tipo, texto, opcoes }

  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});