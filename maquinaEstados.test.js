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
  assert.throws(() => processarMensagem('1', { tipo: 'texto', valor: 'x' }, sessaoEm('ResumoConfirmacao')), /Nenhum handler/);
});

// --- Drill-down de peça e tecido ---

const run = (sessao, tipo, valor) => processarMensagem('1', { tipo, valor }, sessao);

test('MenuPrincipal: fazer_pedido mostra categorias de peça (até 10)', () => {
  const r = run(sessaoEm('MenuPrincipal'), 'list_reply', 'fazer_pedido');
  assert.strictEqual(r.proximoEstado, 'TipoPeca');
  assert.strictEqual(r.mensagem.tipo, 'lista');
  assert.ok(r.mensagem.opcoes.length > 0 && r.mensagem.opcoes.length <= 10);
});

test('TipoPeca: categoria válida guarda e vai para ModeloPeca', () => {
  const s = sessaoEm('TipoPeca');
  const r = run(s, 'list_reply', 'camisa');
  assert.strictEqual(r.proximoEstado, 'ModeloPeca');
  assert.strictEqual(s.dados.categoriaPeca, 'camisa');
});

test('TipoPeca: categoria inválida repete a lista', () => {
  const r = run(sessaoEm('TipoPeca'), 'texto', 'qualquer coisa');
  assert.strictEqual(r.proximoEstado, 'TipoPeca');
  assert.strictEqual(r.mensagem.tipo, 'lista');
});

test('ModeloPeca: correspondência exata avança para TecidoCategoria', () => {
  const s = sessaoEm('ModeloPeca'); s.dados.categoriaPeca = 'camisa';
  const r = run(s, 'texto', 'Camisa Polo');
  assert.strictEqual(r.proximoEstado, 'TecidoCategoria');
  assert.strictEqual(s.dados.peca.origem, 'catalogo');
  assert.strictEqual(r.mensagem.tipo, 'lista');
});

test('ModeloPeca: erro de digitação pede confirmação e "sim" aceita', () => {
  const s = sessaoEm('ModeloPeca'); s.dados.categoriaPeca = 'camisa';
  const r1 = run(s, 'texto', 'camisa pollo');
  assert.strictEqual(r1.proximoEstado, 'ModeloPeca');
  assert.strictEqual(r1.mensagem.tipo, 'botoes');
  const r2 = run(s, 'button_reply', 'sim');
  assert.strictEqual(r2.proximoEstado, 'TecidoCategoria');
  assert.strictEqual(s.dados.peca.nome, 'Camisa Polo');
});

test('ModeloPeca: ambíguo oferece sugestões e escolha avança', () => {
  const s = sessaoEm('ModeloPeca'); s.dados.categoriaPeca = 'camisa';
  const r1 = run(s, 'texto', 'camisa social');
  assert.strictEqual(r1.mensagem.tipo, 'lista');
  const cand = r1.mensagem.opcoes.find((o) => o.id.startsWith('cand:'));
  const r2 = run(s, 'list_reply', cand.id);
  assert.strictEqual(r2.proximoEstado, 'TecidoCategoria');
});

test('ModeloPeca: sem correspondência duas vezes grava texto cru e marca requerHumano', () => {
  const s = sessaoEm('ModeloPeca'); s.dados.categoriaPeca = 'camisa';
  const r1 = run(s, 'texto', 'xyzxyz');
  assert.strictEqual(r1.proximoEstado, 'ModeloPeca');
  const r2 = run(s, 'texto', 'qwerty');
  assert.strictEqual(r2.proximoEstado, 'TecidoCategoria');
  assert.strictEqual(s.dados.peca.requerHumano, true);
  assert.strictEqual(s.dados.peca.textoOriginal, 'qwerty');
});

test('Fluxo de tecido: categoria -> modelo exato -> Cor', () => {
  const s = sessaoEm('TecidoCategoria');
  assert.strictEqual(run(s, 'list_reply', 'malha').proximoEstado, 'ModeloTecido');
  s.estado = 'ModeloTecido'; // o server.js é quem atualiza o estado entre mensagens
  const r = run(s, 'texto', 'dry fit');
  assert.strictEqual(r.proximoEstado, 'Cor');
  assert.strictEqual(s.dados.tecido.nome, 'Dry Fit');
});

// --- Cliente inclui o nome da categoria no texto ---

test('ModeloTecido: "malha piquet" e "piquet" dão o mesmo tecido', () => {
  for (const texto of ['malha piquet', 'piquet']) {
    const sessao = { estado: 'ModeloTecido', dados: { categoriaTecido: 'malha' } };
    const r = run(sessao, 'texto', texto);
    assert.strictEqual(r.proximoEstado, 'Cor', texto);
    assert.strictEqual(sessao.dados.tecido.nome, 'Piquet', texto);
  }
});

test('ModeloPeca: "camisa polo" continua exato mesmo com a categoria no texto', () => {
  const sessao = { estado: 'ModeloPeca', dados: { categoriaPeca: 'camisa' } };
  const r = run(sessao, 'texto', 'camisa polo');
  assert.strictEqual(sessao.dados.peca.nome, 'Camisa Polo');
});

// --- Cor até Prazo ---

test('Cor: texto guarda e vai para Personalizacao com lista de 5 opções', () => {
  const s = sessaoEm('Cor');
  const r = run(s, 'texto', 'azul marinho');
  assert.strictEqual(r.proximoEstado, 'Personalizacao');
  assert.strictEqual(s.dados.cor, 'azul marinho');
  assert.strictEqual(r.mensagem.opcoes.length, 5);
});

test('Cor: entrada que não é texto repete a pergunta', () => {
  const r = run(sessaoEm('Cor'), 'list_reply', 'bordado');
  assert.strictEqual(r.proximoEstado, 'Cor');
});

test('Personalizacao: técnica vai para UploadImagem com aviso do Departamento de Artes', () => {
  for (const id of ['bordado', 'silk', 'sublimacao', 'dtf']) {
    const s = sessaoEm('Personalizacao');
    const r = run(s, 'list_reply', id);
    assert.strictEqual(r.proximoEstado, 'UploadImagem', id);
    assert.strictEqual(s.dados.personalizacao, id);
    assert.match(r.mensagem.texto, /Departamento de Artes/);
  }
});

test('Personalizacao: sem personalização pula o upload', () => {
  const r = run(sessaoEm('Personalizacao'), 'list_reply', 'sem_personalizacao');
  assert.strictEqual(r.proximoEstado, 'TamanhosQuantidades');
});

test('Personalizacao: opção inválida repete a lista', () => {
  const r = run(sessaoEm('Personalizacao'), 'texto', 'qualquer');
  assert.strictEqual(r.proximoEstado, 'Personalizacao');
  assert.strictEqual(r.mensagem.tipo, 'lista');
});

test('UploadImagem: imagem avança; texto repete o pedido', () => {
  assert.strictEqual(run(sessaoEm('UploadImagem'), 'image', 'abc').proximoEstado, 'TamanhosQuantidades');
  assert.strictEqual(run(sessaoEm('UploadImagem'), 'texto', 'oi').proximoEstado, 'UploadImagem');
});

test('TamanhosQuantidades: lê "P-10, M-15, G-8" e soma', () => {
  const s = sessaoEm('TamanhosQuantidades');
  const r = run(s, 'texto', 'P-10, m 15, G:8');
  assert.strictEqual(r.proximoEstado, 'Prazo');
  assert.deepStrictEqual(s.dados.tamanhos, { P: 10, M: 15, G: 8 });
  assert.match(r.mensagem.texto, /33/);
});

test('TamanhosQuantidades: texto fora do formato ou total zero repete', () => {
  for (const t of ['quero umas camisas', 'P-10, algo', 'P-0']) {
    const s = sessaoEm('TamanhosQuantidades');
    assert.strictEqual(run(s, 'texto', t).proximoEstado, 'TamanhosQuantidades', t);
    assert.strictEqual(s.dados.tamanhos, undefined, t);
  }
});

test('Prazo: texto guarda e vai para ResumoConfirmacao; vazio repete', () => {
  const s = sessaoEm('Prazo');
  assert.strictEqual(run(s, 'texto', 'até 15/01').proximoEstado, 'ResumoConfirmacao');
  assert.strictEqual(s.dados.prazo, 'até 15/01');
  assert.strictEqual(run(sessaoEm('Prazo'), 'texto', '   ').proximoEstado, 'Prazo');
});
