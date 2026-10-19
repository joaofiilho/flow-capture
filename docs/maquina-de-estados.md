# Máquina de estados da conversa

Desenho da Camada 2 do roadmap (antes de qualquer código). Cada estado representa "em que ponto da conversa" o cliente está; o bot decide a próxima pergunta com base nisso.

## Diagrama

```mermaid
stateDiagram-v2
    [*] --> Saudacao

    Saudacao --> TipoPeca: nome e empresa informados
    TipoPeca --> Tecido: escolha via lista
    Tecido --> Cor: escolha via lista
    Cor --> Personalizacao: texto livre

    Personalizacao --> UploadImagem: logo bordado / silk
    Personalizacao --> TamanhosQuantidades: sem personalização
    UploadImagem --> TamanhosQuantidades: imagem recebida

    TamanhosQuantidades --> Prazo: texto livre guiado
    Prazo --> ResumoConfirmacao

    ResumoConfirmacao --> Encaminhado: cliente confirma
    ResumoConfirmacao --> CorrecaoCampo: cliente aponta erro

    CorrecaoCampo --> TipoPeca: corrigir peça
    CorrecaoCampo --> Tecido: corrigir tecido
    CorrecaoCampo --> Cor: corrigir cor
    CorrecaoCampo --> Personalizacao: corrigir personalização
    CorrecaoCampo --> TamanhosQuantidades: corrigir tamanhos
    CorrecaoCampo --> Prazo: corrigir prazo
    CorrecaoCampo --> ResumoConfirmacao: volta ao resumo

    Encaminhado --> [*]
```

## Estados e o que cada um faz

| Estado | O que o bot faz | O que espera do cliente |
|---|---|---|
| `Saudacao` | Pergunta nome e empresa | Texto livre |
| `TipoPeca` | Mostra lista (camisa, calça, jaleco, uniforme completo, outro) | Seleção de botão/lista |
| `Tecido` | Mostra lista de materiais disponíveis | Seleção de botão/lista |
| `Cor` | Pergunta a(s) cor(es) desejada(s) | Texto livre |
| `Personalizacao` | Mostra botões: logo bordado / silk / sem personalização | Seleção de botão |
| `UploadImagem` | Pede a imagem do logo/referência | Upload de imagem |
| `TamanhosQuantidades` | Pede quantidade por tamanho (ex: "P-10, M-15, G-8") | Texto livre guiado |
| `Prazo` | Pergunta o prazo desejado | Texto livre ou botões |
| `ResumoConfirmacao` | Reapresenta tudo o que entendeu e pergunta se está correto | Confirmação ou apontamento de erro |
| `CorrecaoCampo` | Pergunta qual campo corrigir | Indicação do campo |
| `Encaminhado` | Salva o pedido com status "aguardando orçamento" e notifica o atendente | — (fim da conversa) |

## Decisão de design a validar

Ao não confirmar o resumo, o cliente é levado a `CorrecaoCampo`, que pergunta qual campo está errado e volta *apenas* para aquela etapa — não reinicia a conversa inteira. Mais trabalho de implementação (precisa reconhecer qual campo o cliente está citando), mas evita o cliente ter que redigitar tudo.

**Alternativa mais simples para o MVP**: se "reiniciar tudo" for aceitável nesta primeira versão, a máquina de estados fica bem mais simples (menos uma ramificação inteira).

## Por que `UploadImagem` é condicional

Esse é o ponto onde o fluxo deixa de ser 100% linear: só existe uma transição para `UploadImagem` se o cliente escolheu "logo bordado" ou "silk" em `Personalizacao`. Se escolher "sem personalização", pula direto para `TamanhosQuantidades`. Essa ramificação é o motivo de usar uma máquina de estados em vez de um simples "próxima pergunta sempre na ordem" — a próxima etapa depende da resposta atual.
