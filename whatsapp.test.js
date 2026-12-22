const test = require('node:test');
const assert = require('node:assert');
const { normalizarDestino, montarPayload } = require('./whatsapp');

test('celular BR sem o nono dígito ganha o 9', () => {
  assert.strictEqual(normalizarDestino('558591793266'), '5585991793266');
});

test('celular BR que já tem o 9 não muda', () => {
  assert.strictEqual(normalizarDestino('5585991793266'), '5585991793266');
});

test('fixo BR e números de outros países não mudam', () => {
  assert.strictEqual(normalizarDestino('558532221111'), '558532221111');
  assert.strictEqual(normalizarDestino('14155550123'), '14155550123');
});

test('lista com até 10 opções vira payload interactive/list', () => {
  const p = montarPayload('55', {
    tipo: 'lista',
    texto: 'Escolha',
    opcoes: [{ id: 'a', titulo: 'Fazer um pedido' }],
  });
  assert.strictEqual(p.interactive.type, 'list');
  assert.strictEqual(p.interactive.action.sections[0].rows[0].id, 'a');
});

test('mais de 3 botões ou mais de 10 linhas lançam erro', () => {
  const muitas = (n) => Array.from({ length: n }, (_, i) => ({ id: String(i), titulo: 't' }));
  assert.throws(() => montarPayload('55', { tipo: 'botoes', texto: 'x', opcoes: muitas(4) }));
  assert.throws(() => montarPayload('55', { tipo: 'lista', texto: 'x', opcoes: muitas(11) }));
});
