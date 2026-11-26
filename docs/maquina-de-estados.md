# Máquina de estados da conversa

Desenho da Camada 2 do roadmap (antes de qualquer código), revisado na Camada 3 para incorporar o catálogo real do negócio fictício (50+ modelos de peça, até 150 tecidos/malhas, 5 opções de personalização) e um menu de intenções na entrada da conversa. Cada estado representa "em que ponto da conversa" o cliente está; o bot decide a próxima pergunta com base nisso.

## Diagrama

```mermaid
stateDiagram-v2
    [*] --> Saudacao

    Saudacao --> MenuPrincipal: nome e empresa informados

    MenuPrincipal --> TipoPeca: fazer pedido
    MenuPrincipal --> ConsultaStatus: consultar status
    MenuPrincipal --> FalarAtendente: falar com vendedor/financeiro

    TipoPeca --> ModeloPeca: categoria escolhida (lista)
    ModeloPeca --> TecidoCategoria: modelo informado (texto validado)

    TecidoCategoria --> ModeloTecido: categoria escolhida (lista)
    ModeloTecido --> Cor: tecido informado (texto validado)

    Cor --> Personalizacao: texto livre

    Personalizacao --> UploadImagem: bordado / silk / sublimação / DTF
    Personalizacao --> TamanhosQuantidades: sem personalização
    UploadImagem --> TamanhosQuantidades: imagem recebida

    TamanhosQuantidades --> Prazo: texto livre guiado
    Prazo --> ResumoConfirmacao

    ResumoConfirmacao --> Encaminhado: cliente confirma
    ResumoConfirmacao --> CorrecaoCampo: cliente aponta erro

    CorrecaoCampo --> TipoPeca: corrigir peça
    CorrecaoCampo --> TecidoCategoria: corrigir tecido
    CorrecaoCampo --> Cor: corrigir cor
    CorrecaoCampo --> Personalizacao: corrigir personalização
    CorrecaoCampo --> TamanhosQuantidades: corrigir tamanhos
    CorrecaoCampo --> Prazo: corrigir prazo
    CorrecaoCampo --> ResumoConfirmacao: volta ao resumo

    Encaminhado --> [*]
    ConsultaStatus --> [*]
    FalarAtendente --> [*]
```

## Estados e o que cada um faz

| Estado | O que o bot faz | O que espera do cliente |
|---|---|---|
| `Saudacao` | Pergunta nome e empresa | Texto livre |
| `MenuPrincipal` | Mostra lista/botões: fazer pedido / consultar status / falar com vendedor-financeiro | Seleção de botão/lista |
| `TipoPeca` | Mostra lista de **categorias** de peça (ex.: camisa, calça, jaleco, uniforme completo, outro) | Seleção de lista |
| `ModeloPeca` | Pergunta o modelo específico dentro da categoria escolhida | Texto livre, validado no backend contra o catálogo (50+ modelos) |
| `TecidoCategoria` | Mostra lista de **categorias** de tecido/malha | Seleção de lista |
| `ModeloTecido` | Pergunta o tecido específico dentro da categoria escolhida | Texto livre, validado no backend contra o catálogo (até 150 opções) |
| `Cor` | Pergunta a(s) cor(es) desejada(s) | Texto livre |
| `Personalizacao` | Mostra lista: bordado / silk / sublimação / DTF / sem personalização | Seleção de lista |
| `UploadImagem` | Pede a imagem do logo/referência; avisa que o Departamento de Artes pode entrar em contato para ajustes de formato | Upload de imagem |
| `TamanhosQuantidades` | Pede quantidade por tamanho (ex: "P-10, M-15, G-8") | Texto livre guiado |
| `Prazo` | Pergunta o prazo desejado | Texto livre ou botões |
| `ResumoConfirmacao` | Reapresenta tudo o que entendeu e pergunta se está correto | Confirmação ou apontamento de erro |
| `CorrecaoCampo` | Pergunta qual campo corrigir | Indicação do campo |
| `Encaminhado` | Salva o pedido com status "aguardando orçamento" e notifica o(s) setor(es) responsável(is) — comercial sempre; Departamento de Artes também, quando há upload de imagem | — (fim da conversa) |
| `ConsultaStatus` | Pede referência do pedido e responde com o status salvo | Texto livre — depende de persistência em banco (Camada 5, ainda não implementada) |
| `FalarAtendente` | Encaminha diretamente para um humano, sem passar pelo fluxo de pedido | — (fim da conversa) |

## Decisão de design (confirmada) — correção de campo

Ao não confirmar o resumo, o cliente é levado a `CorrecaoCampo`, que pergunta qual campo está errado e volta *apenas* para aquela etapa — não reinicia a conversa inteira. Isso exige que o bot reconheça qual campo o cliente está citando (ex.: identificar que "a cor está errada" aponta para o estado `Cor`), o que será tratado quando implementarmos essa parte da máquina de estados.

## Por que `UploadImagem` é condicional

Esse é um dos pontos onde o fluxo deixa de ser 100% linear: só existe uma transição para `UploadImagem` se o cliente escolheu bordado, silk, sublimação ou DTF em `Personalizacao`. Se escolher "sem personalização", pula direto para `TamanhosQuantidades`. Essa ramificação é um dos motivos de usar uma máquina de estados em vez de um simples "próxima pergunta sempre na ordem" — a próxima etapa depende da resposta atual.

## `MenuPrincipal` — menu de intenções (adicionado na Camada 3)

Antes de entrar no fluxo de coleta de pedido, o cliente escolhe o que quer fazer: fazer um pedido novo, consultar o status de um pedido existente, ou falar diretamente com um atendente (vendedor ou financeiro). Isso separa duas coisas que antes estavam misturadas: o fluxo linear de coleta (que já existia) passa a ser *um dos três ramos possíveis* a partir da entrada da conversa, não mais o único caminho.

`ConsultaStatus` e `FalarAtendente` estão formalizados no diagrama, mas sua implementação real é trabalho de camadas futuras: `ConsultaStatus` depende de pedidos persistidos em banco de dados (Camada 5), e ambos dependem de uma lógica de roteamento para humanos ainda não desenhada em detalhe.

## Drill-down híbrido para `TipoPeca` e `Tecido` (adicionado na Camada 3)

O catálogo real da empresa fictícia é grande demais para caber nos limites da API do WhatsApp (3 botões / 10 linhas por lista): 50+ modelos de peça e até 150 tecidos/malhas. A solução é afunilar em duas perguntas por campo:

1. Uma lista (até 10 itens) com as **categorias** — ex.: em `TipoPeca`, "camisa, calça, jaleco, uniforme completo, outro"; em `TecidoCategoria`, algo como "malha, tricoline, oxford, brim" etc.
2. Um texto livre (`ModeloPeca` / `ModeloTecido`) onde o cliente digita o modelo ou tecido específico dentro da categoria escolhida, validado pelo backend contra o catálogo real cadastrado. Se não encontrar correspondência, o bot pode sugerir opções parecidas ou encaminhar para confirmação humana.

Isso mantém a interface sempre dentro dos limites da Meta, mesmo com um catálogo que pode crescer bem além de 10 itens por categoria.

## Personalização com 5 opções (ajustado na Camada 3)

Com Bordado, Silk, Sublimação, DTF e Sem personalização, `Personalizacao` passou de um formato de botões (limite de 3) para um formato de lista (limite de 10) — mesma lógica de interface usada em `TipoPeca` e `TecidoCategoria`, só que sem precisar de uma segunda etapa de afunilamento, já que 5 cabe numa lista só.

## Regra de negócio: Departamento de Artes (adicionado na Camada 3)

Imagens enviadas pelo cliente em `UploadImagem` vêm da internet em praticamente todos os casos, em formatos que normalmente não atendem às exigências técnicas do processo de personalização (bordado/silk/sublimação/DTF). A verificação e o ajuste dessas imagens são responsabilidade do Departamento de Artes da empresa — não do bot, e não uma validação em tempo real na conversa. Por isso essa regra não vira um estado novo: ela afeta (a) o texto que o bot envia em `UploadImagem`, avisando o cliente de que pode haver contato posterior para ajustes, e (b) o roteamento em `Encaminhado`, que passa a notificar o Departamento de Artes além do setor comercial sempre que houver imagem de personalização no pedido.
