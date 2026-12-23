const { catalogos } = require('./carregarCatalogo');
const { validar } = require('./validacaoCatalogo');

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

function mensagemCategorias(tipoCatalogo, texto) {
  return {
    tipo: 'lista',
    texto,
    opcoes: catalogos[tipoCatalogo].categorias.map((c) => ({ id: c.id, titulo: c.nome }))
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

  // Primeira mensagem de cada estado de destino.
  const mensagens = {
    TipoPeca: mensagemCategorias('peca', 'Qual tipo de peça você quer?'),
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

// --- Drill-down: categoria (lista) -> modelo (texto livre validado no catálogo) ---

// Categoria escolhida em lista. Entrada fora da lista repete a pergunta.
function criarHandlerCategoria({ tipoCatalogo, campo, proximoEstado, textoLista, textoModelo }) {
  return function handlerCategoria(entrada, sessao) {
    const categoria = catalogos[tipoCatalogo].categorias.find((c) => c.id === entrada.valor);

    if (!categoria) {
      return {
        proximoEstado: sessao.estado,
        mensagem: mensagemCategorias(tipoCatalogo, `Não entendi. ${textoLista}`)
      };
    }

    sessao.dados[campo] = categoria.id;
    return {
      proximoEstado,
      mensagem: { tipo: 'texto', texto: textoModelo(categoria.nome) }
    };
  };
}

const MAX_TENTATIVAS = 2;

// Modelo digitado pelo cliente, validado contra o catálogo (ver design em
// validacaoCatalogo.js). Confirmação e sugestões ficam dentro do próprio
// estado, guardando `pendente` e `tentativas` na sessão.
function criarHandlerModelo({ tipoCatalogo, campo, campoCategoria, proximoEstado, mensagemProximo, rotulo }) {
  const catalogo = catalogos[tipoCatalogo];

  function avancar(sessao, registro, textoAntes) {
    sessao.dados[campo] = registro;
    delete sessao.dados.pendente;
    delete sessao.dados.tentativas;

    if (sessao.dados.corrigindo) return voltarAoResumo(sessao, textoAntes);

    const proxima = mensagemProximo();
    return {
      proximoEstado,
      mensagem: { ...proxima, texto: textoAntes ? `${textoAntes}\n\n${proxima.texto}` : proxima.texto }
    };
  }

  function aceitar(sessao, item, textoOriginal) {
    return avancar(sessao, { itemId: item.id, nome: item.nome, textoOriginal, origem: 'catalogo' }, `Anotado: ${item.nome}.`);
  }

  function falhar(sessao, texto) {
    sessao.dados.tentativas = (sessao.dados.tentativas || 0) + 1;
    delete sessao.dados.pendente;

    if (sessao.dados.tentativas >= MAX_TENTATIVAS) {
      // Nunca deixa o cliente preso: grava o texto cru e a pessoa resolve no orçamento.
      return avancar(
        sessao,
        { itemId: null, nome: null, textoOriginal: texto, origem: 'texto_livre', requerHumano: true },
        `Não encontrei ${rotulo} no catálogo, mas anotei "${texto}" e nossa equipe confere depois.`
      );
    }

    return {
      proximoEstado: sessao.estado,
      mensagem: { tipo: 'texto', texto: `Não encontrei. Pode descrever ${rotulo} de outro jeito?` }
    };
  }

  return function handlerModelo(entrada, sessao) {
    const dados = sessao.dados;
    const porId = (id) => catalogo.itens.find((i) => i.id === Number(id));

    // Respostas de botão/lista às perguntas de confirmação e sugestão
    if (entrada.tipo === 'button_reply' || entrada.tipo === 'list_reply') {
      if (entrada.valor === 'sim' && dados.pendente) {
        const item = porId(dados.pendente.itemId);
        return aceitar(sessao, item, dados.pendente.textoOriginal);
      }
      if (entrada.valor === 'nao' || entrada.valor === 'nenhum') {
        return falhar(sessao, dados.pendente?.textoOriginal ?? dados.ultimoTexto ?? '');
      }
      if (entrada.valor.startsWith('cand:')) {
        const item = porId(entrada.valor.slice(5));
        if (item) return aceitar(sessao, item, dados.ultimoTexto ?? item.nome);
      }
      return {
        proximoEstado: sessao.estado,
        mensagem: { tipo: 'texto', texto: `Não entendi. Digite o nome ${rotulo}, por favor.` }
      };
    }

    dados.ultimoTexto = entrada.valor;
    delete dados.pendente;
    const cat = catalogo.categorias.find((c) => c.id === dados[campoCategoria]);
    const ignorar = cat ? [cat.nome, cat.id] : [];
    const r = validar(entrada.valor, catalogo.indice, { categoriaId: dados[campoCategoria], ignorar });

    if (r.status === 'exato') return aceitar(sessao, r.item, entrada.valor);

    if (r.status === 'confirmar') {
      dados.pendente = { itemId: r.item.id, textoOriginal: entrada.valor };
      const fora = r.foraDaCategoria ? ' (é de outra categoria)' : '';
      return {
        proximoEstado: sessao.estado,
        mensagem: {
          tipo: 'botoes',
          texto: `Você quis dizer *${r.item.nome}*${fora}?`,
          opcoes: [{ id: 'sim', titulo: 'Sim' }, { id: 'nao', titulo: 'Não' }]
        }
      };
    }

    if (r.status === 'sugestoes') {
      return {
        proximoEstado: sessao.estado,
        mensagem: {
          tipo: 'lista',
          texto: 'Encontrei estas opções parecidas. Qual delas?',
          opcoes: [
            ...r.candidatos.map((c) => ({ id: `cand:${c.item.id}`, titulo: c.item.nome })),
            { id: 'nenhum', titulo: 'Nenhum desses' }
          ]
        }
      };
    }

    return falhar(sessao, entrada.valor);
  };
}

const handlerTipoPeca = criarHandlerCategoria({
  tipoCatalogo: 'peca',
  campo: 'categoriaPeca',
  proximoEstado: 'ModeloPeca',
  textoLista: 'Qual tipo de peça você quer?',
  textoModelo: (nome) => `Qual modelo de ${nome.toLowerCase()}? Digite o nome.`
});

const handlerModeloPeca = criarHandlerModelo({
  tipoCatalogo: 'peca',
  campo: 'peca',
  campoCategoria: 'categoriaPeca',
  proximoEstado: 'TecidoCategoria',
  mensagemProximo: () => mensagemCategorias('tecido', 'Agora o tecido. Qual categoria?'),
  rotulo: 'a peça'
});

const handlerTecidoCategoria = criarHandlerCategoria({
  tipoCatalogo: 'tecido',
  campo: 'categoriaTecido',
  proximoEstado: 'ModeloTecido',
  textoLista: 'Qual categoria de tecido?',
  textoModelo: (nome) => `Qual tecido de ${nome.toLowerCase()}? Digite o nome.`
});

const handlerModeloTecido = criarHandlerModelo({
  tipoCatalogo: 'tecido',
  campo: 'tecido',
  campoCategoria: 'categoriaTecido',
  proximoEstado: 'Cor',
  mensagemProximo: () => ({ tipo: 'texto', texto: 'Qual a cor (ou cores) desejada?' }),
  rotulo: 'o tecido'
});

// --- Cor, personalização, logo, tamanhos e prazo ---

const OPCOES_PERSONALIZACAO = [
  { id: 'bordado', titulo: 'Bordado' },
  { id: 'silk', titulo: 'Silk' },
  { id: 'sublimacao', titulo: 'Sublimação' },
  { id: 'dtf', titulo: 'DTF' },
  { id: 'sem_personalizacao', titulo: 'Sem personalização' }
];

function mensagemPersonalizacao(texto) {
  return { tipo: 'lista', texto, opcoes: OPCOES_PERSONALIZACAO };
}

function handlerCor(entrada, sessao) {
  const cor = String(entrada.valor || '').trim();

  if (entrada.tipo !== 'texto' || !cor) {
    return {
      proximoEstado: 'Cor',
      mensagem: { tipo: 'texto', texto: 'Digite a cor (ou cores) desejada, por favor.' }
    };
  }

  sessao.dados.cor = cor;
  if (sessao.dados.corrigindo) return voltarAoResumo(sessao);

  return {
    proximoEstado: 'Personalizacao',
    mensagem: mensagemPersonalizacao('Anotado. Vai ter personalização?')
  };
}

function handlerPersonalizacao(entrada, sessao) {
  const opcao = OPCOES_PERSONALIZACAO.find((o) => o.id === entrada.valor);

  if (!opcao) {
    return {
      proximoEstado: 'Personalizacao',
      mensagem: mensagemPersonalizacao('Não entendi. Escolha uma das opções da lista, por favor.')
    };
  }

  sessao.dados.personalizacao = opcao.id;

  // Só há envio de imagem quando existe técnica de personalização
  if (opcao.id === 'sem_personalizacao') {
    delete sessao.dados.imagem; // numa correção, a imagem anterior não vale mais
    if (sessao.dados.corrigindo) return voltarAoResumo(sessao);
    return { proximoEstado: 'TamanhosQuantidades', mensagem: mensagemTamanhos() };
  }

  return {
    proximoEstado: 'UploadImagem',
    mensagem: { tipo: 'texto', texto: TEXTO_UPLOAD }
  };
}

const TEXTO_UPLOAD =
  'Envie a imagem do logo ou da referência. Atenção: nosso Departamento de Artes ' +
  'pode entrar em contato para ajustar o formato do arquivo ao processo escolhido.';

function mensagemTamanhos() {
  return {
    tipo: 'texto',
    texto: 'Quantas peças de cada tamanho? Exemplo: P-10, M-15, G-8'
  };
}

// Esqueleto: o recebimento real da imagem (baixar a mídia e subir no Cloudinary)
// é a Camada 4. Por ora só reconhece `entrada.tipo === 'image'` e avança, sem guardar o arquivo.
// TODO (Camada 4): ler type 'image' no webhook, baixar a mídia e salvar em dados.imagem.
function handlerUploadImagem(entrada, sessao) {
  if (entrada.tipo !== 'image') {
    return {
      proximoEstado: 'UploadImagem',
      mensagem: { tipo: 'texto', texto: `Preciso da imagem para seguir. ${TEXTO_UPLOAD}` }
    };
  }

  if (sessao.dados.corrigindo) return voltarAoResumo(sessao);
  return { proximoEstado: 'TamanhosQuantidades', mensagem: mensagemTamanhos() };
}

// "P-10, M-15, G-8" -> { P: 10, M: 15, G: 8 }; devolve null se algum trecho não casar
function lerTamanhos(texto) {
  const partes = String(texto || '').split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean);
  if (partes.length === 0) return null;

  const tamanhos = {};
  for (const parte of partes) {
    const m = parte.match(/^([A-Za-z0-9]{1,4})\s*[-:=x]?\s*(\d+)$/);
    if (!m) return null;
    const tamanho = m[1].toUpperCase();
    tamanhos[tamanho] = (tamanhos[tamanho] || 0) + Number(m[2]);
  }
  return tamanhos;
}

function handlerTamanhosQuantidades(entrada, sessao) {
  const tamanhos = entrada.tipo === 'texto' ? lerTamanhos(entrada.valor) : null;
  const total = tamanhos ? Object.values(tamanhos).reduce((a, b) => a + b, 0) : 0;

  if (!tamanhos || total === 0) {
    return {
      proximoEstado: 'TamanhosQuantidades',
      mensagem: {
        tipo: 'texto',
        texto: 'Não consegui entender. Informe tamanho e quantidade separados por vírgula. Exemplo: P-10, M-15, G-8'
      }
    };
  }

  sessao.dados.tamanhos = tamanhos;
  if (sessao.dados.corrigindo) return voltarAoResumo(sessao);

  return {
    proximoEstado: 'Prazo',
    mensagem: { tipo: 'texto', texto: `Anotei ${total} peças. Para quando você precisa do pedido?` }
  };
}

// O prazo é só o que o cliente deseja: o bot nunca informa prazo de produção.
function handlerPrazo(entrada, sessao) {
  const prazo = String(entrada.valor || '').trim();

  if (entrada.tipo !== 'texto' || !prazo) {
    return {
      proximoEstado: 'Prazo',
      mensagem: { tipo: 'texto', texto: 'Digite o prazo desejado, por favor. Exemplo: até 15/01.' }
    };
  }

  sessao.dados.prazo = prazo;
  return voltarAoResumo(sessao);
}

// --- Resumo, correção de campo e encaminhamento ---

function nomeDoItem(item) {
  if (!item) return 'não informado';
  return item.nome || `${item.textoOriginal} (nossa equipe confere)`;
}

function textoTamanhos(tamanhos) {
  const total = Object.values(tamanhos).reduce((a, b) => a + b, 0);
  const lista = Object.entries(tamanhos).map(([t, q]) => `${t}-${q}`).join(', ');
  return `${lista} (${total} peças)`;
}

function mensagemResumo(dados, textoAntes) {
  const personalizacao = OPCOES_PERSONALIZACAO.find((o) => o.id === dados.personalizacao);
  const linhas = [
    '*Resumo do pedido*',
    `Peça: ${nomeDoItem(dados.peca)}`,
    `Tecido: ${nomeDoItem(dados.tecido)}`,
    `Cor: ${dados.cor}`,
    `Personalização: ${personalizacao ? personalizacao.titulo : 'não informada'}`,
    ...(dados.imagem ? ['Imagem: recebida'] : []),
    `Tamanhos: ${dados.tamanhos ? textoTamanhos(dados.tamanhos) : 'não informados'}`,
    `Prazo desejado: ${dados.prazo}`,
    '',
    'Está tudo certo?'
  ];

  return {
    tipo: 'botoes',
    texto: (textoAntes ? `${textoAntes}\n\n` : '') + linhas.join('\n'),
    opcoes: [
      { id: 'confirmar', titulo: 'Confirmar' },
      { id: 'corrigir', titulo: 'Corrigir' }
    ]
  };
}

// Fim de uma etapa (ou de uma correção): apresenta o resumo e encerra o modo de correção.
function voltarAoResumo(sessao, textoAntes) {
  delete sessao.dados.corrigindo;
  return { proximoEstado: 'ResumoConfirmacao', mensagem: mensagemResumo(sessao.dados, textoAntes) };
}

const CAMPOS_CORRECAO = [
  { id: 'peca', titulo: 'Peça', estado: 'TipoPeca' },
  { id: 'tecido', titulo: 'Tecido', estado: 'TecidoCategoria' },
  { id: 'cor', titulo: 'Cor', estado: 'Cor' },
  { id: 'personalizacao', titulo: 'Personalização', estado: 'Personalizacao' },
  { id: 'tamanhos', titulo: 'Tamanhos', estado: 'TamanhosQuantidades' },
  { id: 'prazo', titulo: 'Prazo', estado: 'Prazo' }
];

// Pergunta de cada etapa quando o cliente volta a ela para corrigir
const MENSAGEM_DO_ESTADO = {
  TipoPeca: () => mensagemCategorias('peca', 'Qual tipo de peça você quer?'),
  TecidoCategoria: () => mensagemCategorias('tecido', 'Qual categoria de tecido?'),
  Cor: () => ({ tipo: 'texto', texto: 'Qual a cor (ou cores) desejada?' }),
  Personalizacao: () => mensagemPersonalizacao('Vai ter personalização?'),
  TamanhosQuantidades: () => mensagemTamanhos(),
  Prazo: () => ({ tipo: 'texto', texto: 'Para quando você precisa do pedido?' })
};

function handlerResumoConfirmacao(entrada, sessao) {
  if (entrada.valor === 'confirmar') {
    notificarSetores(sessao.dados);
    return {
      proximoEstado: 'Encaminhado',
      mensagem: {
        tipo: 'texto',
        texto: 'Pedido registrado! Nossa equipe vai analisar e entrar em contato com o orçamento.'
      }
    };
  }

  if (entrada.valor === 'corrigir') {
    return { proximoEstado: 'CorrecaoCampo', mensagem: mensagemCorrecao('Qual informação você quer corrigir?') };
  }

  return {
    proximoEstado: 'ResumoConfirmacao',
    mensagem: mensagemResumo(sessao.dados, 'Não entendi. Use os botões abaixo.')
  };
}

function mensagemCorrecao(texto) {
  return {
    tipo: 'lista',
    texto,
    opcoes: [
      ...CAMPOS_CORRECAO.map((c) => ({ id: c.id, titulo: c.titulo })),
      { id: 'voltar', titulo: 'Voltar ao resumo' }
    ]
  };
}

// Volta só à etapa do campo escolhido; ao terminar, o handler da etapa devolve ao resumo
// (marca `corrigindo`), sem refazer a conversa inteira.
function handlerCorrecaoCampo(entrada, sessao) {
  if (entrada.valor === 'voltar') return voltarAoResumo(sessao);

  const campo = CAMPOS_CORRECAO.find((c) => c.id === entrada.valor);
  if (!campo) {
    return {
      proximoEstado: 'CorrecaoCampo',
      mensagem: mensagemCorrecao('Não entendi. Escolha uma das opções da lista, por favor.')
    };
  }

  sessao.dados.corrigindo = true;
  return { proximoEstado: campo.estado, mensagem: MENSAGEM_DO_ESTADO[campo.estado]() };
}

// Sem persistência (Camada 5) nem canal de notificação definido: por ora só registra em log
// quem seria avisado. Comercial sempre; Departamento de Artes quando há imagem.
function notificarSetores(dados) {
  const setores = ['comercial'];
  if (dados.imagem) setores.push('artes');
  console.log('[Encaminhado] pedido aguardando orçamento. Setores:', setores.join(', '));
  console.log(mensagemResumo(dados).texto);
}

// Estado terminal: o pedido já foi encaminhado.
function handlerEncaminhado(entrada, sessao) {
  return {
    proximoEstado: 'Encaminhado',
    mensagem: {
      tipo: 'texto',
      texto: 'Seu pedido já foi encaminhado. Nossa equipe entra em contato em breve.'
    }
  };
}

const handlers = {
  Saudacao: handlerSaudacao,
  MenuPrincipal: handlerMenuPrincipal,
  FalarAtendente: handlerFalarAtendente,
  ConsultaStatus: handlerConsultaStatus,
  TipoPeca: handlerTipoPeca,
  ModeloPeca: handlerModeloPeca,
  TecidoCategoria: handlerTecidoCategoria,
  ModeloTecido: handlerModeloTecido,
  Cor: handlerCor,
  Personalizacao: handlerPersonalizacao,
  UploadImagem: handlerUploadImagem,
  TamanhosQuantidades: handlerTamanhosQuantidades,
  Prazo: handlerPrazo,
  ResumoConfirmacao: handlerResumoConfirmacao,
  CorrecaoCampo: handlerCorrecaoCampo,
  Encaminhado: handlerEncaminhado
};

function processarMensagem(numero, entrada, sessao) {
  const handler = handlers[sessao.estado];

  if (!handler) {
    throw new Error(`Nenhum handler implementado para o estado: ${sessao.estado}`);
  }

  return handler(entrada, sessao);
}

module.exports = { processarMensagem };