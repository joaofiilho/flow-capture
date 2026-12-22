const OPCOES_MENU = [
  { id: 'fazer_pedido', titulo: 'Fazer um pedido' },
  { id: 'consultar_status', titulo: 'Consultar status' },
  { id: 'falar_atendente', titulo: 'Falar com atendente' }
];

function handlerSaudacao(entrada, sessao) {
  // Nesta etapa, qualquer texto é aceito como "nome e empresa informados"
  sessao.dados.saudacaoTexto = entrada.valor;

  return {
    proximoEstado: 'MenuPrincipal',
    mensagem: {
      tipo: 'lista',
      texto: 'Legal! O que você gostaria de fazer?',
      opcoes: OPCOES_MENU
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

  // Primeira mensagem de cada estado de destino. TipoPeca ainda é placeholder.
  const mensagens = {
    TipoPeca: { tipo: 'texto', texto: '(placeholder) indo para TipoPeca' },
    ConsultaStatus: { tipo: 'texto', texto: 'Informe o número de referência do seu pedido.' },
    FalarAtendente: { tipo: 'texto', texto: 'Certo! Vou encaminhar você para um atendente. Aguarde um momento.' }
  };

  return { proximoEstado, mensagem: mensagens[proximoEstado] };
}

// Estado terminal: o cliente já foi encaminhado, só reforçamos o aviso e permanecemos aqui.
function handlerFalarAtendente(entrada, sessao) {
  return {
    proximoEstado: 'FalarAtendente',
    mensagem: {
      tipo: 'texto',
      texto: 'Você já foi encaminhado para um atendente. Em breve alguém responde por aqui.'
    }
  };
}

// Sem persistência (Camada 5) não há pedido para consultar: avisamos e
// devolvemos o cliente ao menu, já com a lista, para não ficar preso no estado.
function handlerConsultaStatus(entrada, sessao) {
  return {
    proximoEstado: 'MenuPrincipal',
    mensagem: {
      tipo: 'lista',
      texto: 'A consulta de status ainda não está disponível. Posso ajudar com outra coisa?',
      opcoes: OPCOES_MENU
    }
  };
}

const handlers = {
  Saudacao: handlerSaudacao,
  MenuPrincipal: handlerMenuPrincipal,
  FalarAtendente: handlerFalarAtendente,
  ConsultaStatus: handlerConsultaStatus
};

function processarMensagem(numero, entrada, sessao) {
  const handler = handlers[sessao.estado];

  if (!handler) {
    throw new Error(`Nenhum handler implementado para o estado: ${sessao.estado}`);
  }

  return handler(entrada, sessao);
}

module.exports = { processarMensagem };