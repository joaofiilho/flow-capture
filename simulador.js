// simulador.js — simulador de chat no navegador (só para desenvolvimento/demo).
// Usa o MESMO código do bot (sessoes + máquina de estados + montarPayload do
// whatsapp.js), mas em vez de enviar pela Cloud API devolve o payload à página.
// Assim dá para testar o fluxo inteiro sem a Meta, vendo o que o WhatsApp veria
// (inclusive os cortes de título e os limites de botões/linhas).
// Rodar: npm run simulador  →  http://localhost:3001

const express = require('express');
const path = require('path');

const { getSessao, atualizarEstado } = require('./sessoes');
const { processarMensagem } = require('./maquinaEstados');
const { montarPayload } = require('./whatsapp');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'simulador')));

// Corpo: { sessionId, entrada: { tipo: 'texto'|'button_reply'|'list_reply', valor } }
// Cada sessionId é um "número" fictício; "Reiniciar" na página gera um novo.
app.post('/api/mensagem', (req, res) => {
  const { sessionId, entrada } = req.body ?? {};
  if (!sessionId || !entrada?.tipo) {
    return res.status(400).json({ erro: 'sessionId e entrada são obrigatórios' });
  }

  try {
    const numero = `sim-${sessionId}`;
    const sessao = getSessao(numero);
    const estadoAntes = sessao.estado;
    const resultado = processarMensagem(numero, entrada, sessao);
    const payload = montarPayload(numero, resultado.mensagem);
    atualizarEstado(numero, resultado.proximoEstado);

    res.json({ payload, estadoAntes, estado: resultado.proximoEstado, dados: sessao.dados });
  } catch (err) {
    // ex.: estado sem handler ainda, ou botões/lista fora dos limites da Cloud API
    res.status(500).json({ erro: err.message });
  }
});

if (require.main === module) {
  const PORT = process.env.SIMULADOR_PORT || 3001;
  app.listen(PORT, () => console.log(`Simulador em http://localhost:${PORT}`));
}

module.exports = { app };
