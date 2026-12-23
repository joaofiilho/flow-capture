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
  assert.throws(() => processarMensagem('1', { tipo: 'texto', valor: 'x' }, sessaoEm('EstadoInexistente')), /Nenhum handler/);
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

// --- ResumoConfirmacao, CorrecaoCampo e Encaminhado ---

const dadosCompletos = () => ({
  peca: { itemId: 1, nome: 'Camisa Polo', origem: 'catalogo' },
  tecido: { itemId: 2, nome: 'Piquet', origem: 'catalogo' },
  cor: 'azul',
  personalizacao: 'bordado',
  tamanhos: { P: 10, M: 15 },
  prazo: 'até 15/01'
});

const sessaoCompleta = (estado, extra = {}) => ({ estado, dados: { ...dadosCompletos(), ...extra } });

test('Prazo: apresenta o resumo com botões Confirmar e Corrigir', () => {
  const s = sessaoCompleta('Prazo');
  const r = run(s, 'texto', 'até 20/01');
  assert.strictEqual(r.proximoEstado, 'ResumoConfirmacao');
  assert.strictEqual(r.mensagem.tipo, 'botoes');
  assert.match(r.mensagem.texto, /Camisa Polo/);
  assert.match(r.mensagem.texto, /Piquet/);
  assert.match(r.mensagem.texto, /P-10, M-15 \(25 peças\)/);
  assert.match(r.mensagem.texto, /Prazo desejado: até 20\/01/);
});

test('ResumoConfirmacao: confirmar encaminha e avisa só o comercial sem imagem', () => {
  const logs = [];
  const original = console.log;
  console.log = (...a) => logs.push(a.join(' '));
  try {
    const r = run(sessaoCompleta('ResumoConfirmacao'), 'button_reply', 'confirmar');
    assert.strictEqual(r.proximoEstado, 'Encaminhado');
  } finally {
    console.log = original;
  }
  assert.ok(logs.some((l) => /Setores: comercial$/.test(l)));
});

test('ResumoConfirmacao: com imagem também avisa o Departamento de Artes', () => {
  const logs = [];
  const original = console.log;
  console.log = (...a) => logs.push(a.join(' '));
  try {
    run(sessaoCompleta('ResumoConfirmacao', { imagem: { url: 'x' } }), 'button_reply', 'confirmar');
  } finally {
    console.log = original;
  }
  assert.ok(logs.some((l) => /Setores: comercial, artes/.test(l)));
});

test('ResumoConfirmacao: corrigir abre a lista de campos; texto solto repete o resumo', () => {
  const r = run(sessaoCompleta('ResumoConfirmacao'), 'button_reply', 'corrigir');
  assert.strictEqual(r.proximoEstado, 'CorrecaoCampo');
  assert.strictEqual(r.mensagem.opcoes.length, 7);
  const r2 = run(sessaoCompleta('ResumoConfirmacao'), 'texto', 'hm');
  assert.strictEqual(r2.proximoEstado, 'ResumoConfirmacao');
  assert.strictEqual(r2.mensagem.tipo, 'botoes');
});

test('CorrecaoCampo: cada campo leva à sua etapa e liga o modo de correção', () => {
  const esperado = {
    peca: 'TipoPeca', tecido: 'TecidoCategoria', cor: 'Cor',
    personalizacao: 'Personalizacao', tamanhos: 'TamanhosQuantidades', prazo: 'Prazo'
  };
  for (const [campo, estado] of Object.entries(esperado)) {
    const s = sessaoCompleta('CorrecaoCampo');
    assert.strictEqual(run(s, 'list_reply', campo).proximoEstado, estado, campo);
    assert.strictEqual(s.dados.corrigindo, true, campo);
  }
});

test('CorrecaoCampo: voltar e entrada inválida', () => {
  assert.strictEqual(run(sessaoCompleta('CorrecaoCampo'), 'list_reply', 'voltar').proximoEstado, 'ResumoConfirmacao');
  assert.strictEqual(run(sessaoCompleta('CorrecaoCampo'), 'texto', 'a cor').proximoEstado, 'CorrecaoCampo');
});

test('Correção da cor volta direto ao resumo, sem refazer o resto', () => {
  const s = sessaoCompleta('CorrecaoCampo');
  run(s, 'list_reply', 'cor');
  s.estado = 'Cor';
  const r = run(s, 'texto', 'vermelho');
  assert.strictEqual(r.proximoEstado, 'ResumoConfirmacao');
  assert.strictEqual(s.dados.cor, 'vermelho');
  assert.strictEqual(s.dados.corrigindo, undefined);
  assert.strictEqual(s.dados.tamanhos.P, 10); // o resto ficou intacto
});

test('Correção do tecido: categoria, modelo e volta ao resumo', () => {
  const s = sessaoCompleta('CorrecaoCampo');
  run(s, 'list_reply', 'tecido'); s.estado = 'TecidoCategoria';
  assert.strictEqual(run(s, 'list_reply', 'malha').proximoEstado, 'ModeloTecido');
  s.estado = 'ModeloTecido';
  const r = run(s, 'texto', 'Dry Fit');
  assert.strictEqual(r.proximoEstado, 'ResumoConfirmacao');
  assert.strictEqual(s.dados.tecido.nome, 'Dry Fit');
});

test('Correção da personalização: técnica passa por UploadImagem; sem personalização volta direto', () => {
  const a = sessaoCompleta('CorrecaoCampo');
  run(a, 'list_reply', 'personalizacao'); a.estado = 'Personalizacao';
  assert.strictEqual(run(a, 'list_reply', 'silk').proximoEstado, 'UploadImagem');
  a.estado = 'UploadImagem';
  assert.strictEqual(run(a, 'image', 'id').proximoEstado, 'ResumoConfirmacao');

  const b = sessaoCompleta('CorrecaoCampo', { imagem: { url: 'x' } });
  run(b, 'list_reply', 'personalizacao'); b.estado = 'Personalizacao';
  assert.strictEqual(run(b, 'list_reply', 'sem_personalizacao').proximoEstado, 'ResumoConfirmacao');
  assert.strictEqual(b.dados.imagem, undefined);
});

test('Correção de tamanhos e prazo voltam ao resumo', () => {
  const a = sessaoCompleta('CorrecaoCampo');
  run(a, 'list_reply', 'tamanhos'); a.estado = 'TamanhosQuantidades';
  assert.strictEqual(run(a, 'texto', 'G-5').proximoEstado, 'ResumoConfirmacao');
  assert.deepStrictEqual(a.dados.tamanhos, { G: 5 });
});

test('Encaminhado: estado terminal', () => {
  const r = run(sessaoCompleta('Encaminhado'), 'texto', 'oi');
  assert.strictEqual(r.proximoEstado, 'Encaminhado');
});
