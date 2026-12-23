// validacaoCatalogo.js — função pura, sem dependências
const STOPWORDS = new Set(['de','da','do','das','dos','com','para','a','o','e','em']);

function normalizar(txt) {
  return txt
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')   // tira acentos
    .replace(/[^a-z0-9\s]/g, ' ')                        // tira pontuação/emoji
    .split(/\s+/).filter(t => t && !STOPWORDS.has(t))
    .map(t => (t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t)) // plural simples
    .join(' ');
}

// Damerau-Levenshtein (transposição conta como 1 erro)
function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const c = a[i-1] === b[j-1] ? 0 : 1;
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + c);
    if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1])
      d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1);
  }
  return d[a.length][b.length];
}
const similaridade = (a, b) => 1 - distancia(a, b) / Math.max(a.length, b.length, 1);

function pontuar(q, termo) {                       // 0..1
  const compacto = s => s.replace(/\s/g, '');      // "dry fit" == "dryfit"
  const tq = q.split(' '), tt = termo.split(' ');
  const contido = tq.every(t => tt.includes(t)) ? 0.95 : 0; // todos os tokens do cliente estão no item
  return Math.max(similaridade(q, termo), similaridade(compacto(q), compacto(termo)), contido);
}

function indexar(itens) {                           // roda 1x ao carregar
  return itens.filter(i => i.ativo !== false).map(i => ({
    ...i, termos: [i.nome, ...(i.aliases || [])].map(normalizar),
  }));
}

// Cliente costuma incluir o nome da categoria ("malha piquet"). Se o texto
// inteiro não dá correspondência exata, tenta de novo sem esses termos.
// `ignorar`: textos a descartar da consulta (ex.: nome e id da categoria).
function validar(texto, indice, { categoriaId = null, ignorar = [] } = {}) {
  const r = validarTexto(texto, indice, categoriaId);
  if (r.status === 'exato' || !ignorar.length) return r;
  const descartar = new Set(ignorar.flatMap(t => normalizar(t).split(' ')));
  const sem = normalizar(texto).split(' ').filter(t => !descartar.has(t)).join(' ');
  if (!sem || sem === normalizar(texto)) return r;
  const r2 = validarTexto(sem, indice, categoriaId);
  return r2.status === 'exato' ? r2 : r;
}

function validarTexto(texto, indice, categoriaId) {
  const q = normalizar(texto);
  if (!q) return { status: 'nenhum', candidatos: [] };
  const rank = lista => lista
    .map(i => ({ item: i, score: Math.max(...i.termos.map(t => t === q ? 1 : pontuar(q, t))) }))
    .sort((x, y) => y.score - x.score);
  const escopo = categoriaId ? indice.filter(i => i.categoriaId === categoriaId) : indice;
  let r = rank(escopo);
  let foraDaCategoria = false;
  if ((!r[0] || r[0].score < 0.6) && categoriaId) {  // tenta no catálogo todo
    const g = rank(indice);
    if (g[0] && g[0].score >= 0.85) { r = g; foraDaCategoria = true; }
  }
  const [top, segundo] = r;
  if (!top || top.score < 0.6) return { status: 'nenhum', candidatos: [] };
  const folga = top.score - (segundo ? segundo.score : 0);
  const cand = r.filter(x => x.score >= 0.6).slice(0, 4);
  if (top.score === 1 && folga > 0 && !foraDaCategoria) return { status: 'exato', item: top.item, candidatos: [top] };
  if (top.score >= 0.85 && folga >= 0.08) return { status: 'confirmar', item: top.item, candidatos: cand, foraDaCategoria };
  return { status: 'sugestoes', candidatos: cand, foraDaCategoria };
}
module.exports = { normalizar, distancia, validar, indexar };
