const test = require('node:test');
const assert = require('node:assert');
const { app } = require('./simulador');

async function post(server, body) {
  const { port } = server.address();
  const r = await fetch(`http://localhost:${port}/api/mensagem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { status: r.status, json: await r.json() };
}

test('simulador percorre Saudacao → MenuPrincipal → TipoPeca com a máquina real', async () => {
  const server = app.listen(0);
  try {
    const sessionId = 'teste-' + Date.now();
    const a = await post(server, { sessionId, entrada: { tipo: 'texto', valor: 'Ana, Escola X' } });
    assert.equal(a.json.estado, 'MenuPrincipal');
    assert.equal(a.json.payload.interactive.type, 'list');

    const b = await post(server, { sessionId, entrada: { tipo: 'list_reply', valor: 'fazer_pedido' } });
    assert.equal(b.json.estado, 'TipoPeca');

    const c = await post(server, {});
    assert.equal(c.status, 400);
  } finally {
    server.close();
  }
});
