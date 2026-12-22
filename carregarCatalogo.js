// Carrega os catálogos (JSON) e monta o índice de busca uma vez, ao subir o servidor.
// Catálogo de exemplo: a lista real de modelos e tecidos ainda não chegou.
const { indexar } = require('./validacaoCatalogo');

function carregar(dados) {
  return {
    categorias: [...dados.categorias].sort((a, b) => a.ordem - b.ordem),
    itens: dados.itens,
    indice: indexar(dados.itens)
  };
}

const catalogos = {
  peca: carregar(require('./catalogo/pecas.json')),
  tecido: carregar(require('./catalogo/tecidos.json'))
};

// A lista do WhatsApp aceita no máximo 10 linhas
for (const [tipo, c] of Object.entries(catalogos)) {
  if (c.categorias.length > 10) {
    throw new Error(`Catálogo "${tipo}" tem ${c.categorias.length} categorias (máximo 10)`);
  }
}

module.exports = { catalogos };
