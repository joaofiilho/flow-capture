const test = require('node:test');
const assert = require('node:assert');
const { processarMensagem } = require('./maquinaEstados');

const sessaoEm = (estado) => ({ estado, dados: {} });

test('MenuPrincipal: consultar_status pede a referência do pedido', () => {
  const r = processarMensagem('1', { tipo: 'list_reply', valor: 'consultar_status' }, sessaoEm('MenuPrincipal'));
  assert.strictEqual(r.proximoEstado, 'ConsultaStatus');
  assert.match(r.mensagem.texto, /referência/);
});

test('MenuPrincipal: falar_atendente encaminha', () => {
  const r = processarMensagem('1', { tipo: 'list_reply', valor: 'falar_atendente' }, sessaoEm('MenuPrincipal'));
  assert.strictEqual(r.proximoEstado, 'FalarAtendente');
});

test('FalarAtendente permanece no estado', () => {
  const r = processarMensagem('1', { tipo: 'texto', valor: 'oi' }, sessaoEm('FalarAtendente'));
  assert.strictEqual(r.proximoEstado, 'FalarAtendente');
});

test('ConsultaStatus volta ao menu com a lista de opções', () => {
  const r = processarMensagem('1', { tipo: 'texto', valor: '123' }, sessaoEm('ConsultaStatus'));
  assert.strictEqual(r.proximoEstado, 'MenuPrincipal');
  assert.strictEqual(r.mensagem.tipo, 'lista');
  assert.strictEqual(r.mensagem.opcoes.length, 3);
});

test('estado sem handler lança erro explícito', () => {
  assert.throws(() => processarMensagem('1', { tipo: 'texto', valor: 'x' }, sessaoEm('Cor')), /Nenhum handler/);
});
