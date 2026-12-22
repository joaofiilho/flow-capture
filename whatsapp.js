// whatsapp.js — envio real via WhatsApp Cloud API
// Recebe o formato da máquina de estados: { tipo, texto, opcoes }
//   tipo: 'texto' | 'botoes' | 'lista'
//   opcoes: [{ id, titulo, descricao? }]  (botões: até 3 | lista: até 10)
//   textoBotao (opcional, só lista): rótulo do botão que abre a lista

const GRAPH_URL = 'https://graph.facebook.com/v21.0';

function cortar(valor, max) {
  const s = String(valor ?? '');
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function montarPayload(para, mensagem) {
  const { tipo, texto, opcoes = [], textoBotao } = mensagem;
  const base = { messaging_product: 'whatsapp', to: para };

  if (tipo === 'texto' || !opcoes.length) {
    return { ...base, type: 'text', text: { body: cortar(texto, 4096) } };
  }

  if (tipo === 'botoes') {
    if (opcoes.length > 3) {
      throw new Error(`Botões aceitam no máximo 3 opções (recebido ${opcoes.length}). Use tipo "lista".`);
    }
    return {
      ...base,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: cortar(texto, 1024) },
        action: {
          buttons: opcoes.map((o) => ({
            type: 'reply',
            reply: { id: cortar(o.id, 256), title: cortar(o.titulo, 20) },
          })),
        },
      },
    };
  }

  if (tipo === 'lista') {
    if (opcoes.length > 10) {
      throw new Error(`Lista aceita no máximo 10 linhas (recebido ${opcoes.length}).`);
    }
    return {
      ...base,
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: cortar(texto, 1024) },
        action: {
          button: cortar(textoBotao || 'Ver opções', 20),
          sections: [
            {
              title: 'Opções',
              rows: opcoes.map((o) => ({
                id: cortar(o.id, 200),
                title: cortar(o.titulo, 24),
                ...(o.descricao ? { description: cortar(o.descricao, 72) } : {}),
              })),
            },
          ],
        },
      },
    };
  }

  throw new Error(`Tipo de mensagem desconhecido: ${tipo}`);
}

async function enviarMensagem(para, mensagem) {
  const payload = montarPayload(para, mensagem);
  const url = `${GRAPH_URL}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const corpo = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(`WhatsApp API ${resp.status}: ${JSON.stringify(corpo.error ?? corpo)}`);
  }
  return corpo;
}

module.exports = { enviarMensagem, montarPayload };
