const sessoes = {};

function getSessao(numero) {
  if (!sessoes[numero]) {
    sessoes[numero] = {
      estado: 'Saudacao',
      dados: {}
    };
  }
  return sessoes[numero];
}

function atualizarEstado(numero, novoEstado) {
  const sessao = getSessao(numero);
  sessao.estado = novoEstado;
}

module.exports = { getSessao, atualizarEstado };