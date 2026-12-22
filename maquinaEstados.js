function handlerSaudacao(entrada, sessao) {
  // Nesta etapa, qualquer texto é aceito como "nome e empresa informados"
  sessao.dados.saudacaoTexto = entrada.valor;

  return {
    proximoEstado: 'MenuPrincipal',
    mensagem: {
      tipo: 'lista',
      texto: 'Legal! O que você gostaria de fazer?',
      opcoes: [
        { id: 'fazer_pedido', titulo: 'Fazer um pedido' },
        { id: 'consultar_status', titulo: 'Consultar status' },
        { id: 'falar_atendente', titulo: 'Falar com atendente' }
      ]
    }
  };
}

function handlerMenuPrincipal(entrada, sessao) {
  const mapa = {
    fazer_pedido: 'TipoPeca',
    consultar_status: 'ConsultaStatus',
    falar_atendente: 'FalarAtendente'
  };

  const proximoEstado = mapa[entrada.valor];

  if (!proximoEstado) {
    // cliente mandou algo que não é nenhuma das 3 opções da lista
    return {
      proximoEstado: 'MenuPrincipal',
      mensagem: { tipo: 'texto', texto: 'Não entendi. Escolha uma das opções da lista, por favor.' }
    };
  }

  // TODO: cada um desses três estados ainda não tem handler —
  // isso é assunto da próxima rodada de testes.
  return {
    proximoEstado,
    mensagem: { tipo: 'texto', texto: `(placeholder) indo para ${proximoEstado}` }
  };
}

const handlers = {
  Saudacao: handlerSaudacao,
  MenuPrincipal: handlerMenuPrincipal
};

function processarMensagem(numero, entrada, sessao) {
  const handler = handlers[sessao.estado];

  if (!handler) {
    throw new Error(`Nenhum handler implementado para o estado: ${sessao.estado}`);
  }

  return handler(entrada, sessao);
}

module.exports = { processarMensagem };