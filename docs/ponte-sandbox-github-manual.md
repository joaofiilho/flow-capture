# Ponte sandbox → GitHub → máquina local: manual de aprendizado

Este documento registra, passo a passo e com explicação do *porquê*, tudo o que foi feito nesta sessão para levar o repositório `whatsapp-uniform-order-bot` do sandbox (onde ele nasceu, com os primeiros 5 commits) até a máquina Linux do João, passando pelo GitHub. A ideia é a mesma do manual da Camada 1: não só "o que foi feito", mas "o que cada peça faz e por que ela foi necessária".

Contexto: até este ponto, o repositório só existia dentro do ambiente de nuvem (sandbox) usado nas sessões anteriores — onde foram desenhados o `CLAUDE.md`, o `.gitignore` e a máquina de estados (`docs/maquina-de-estados.md`), com 5 commits de histórico. João já tinha, na própria máquina, Terminal, Claude Code e VS Code instalados, mas precisava desse repositório ali, conectado ao GitHub, para seguir o modelo de colaboração combinado (ele executa o código e as conexões externas com a própria mão).

---

## 1. Por que não foi só "fazer o push" direto do sandbox

A primeira tentativa foi checar se o sandbox já tinha autenticação do GitHub configurada (via `gh auth status`), o que teria permitido criar o repositório remoto e enviar os commits direto por aqui, sem passos extras.

Resultado: `gh auth status` falhou — `Failed to log in to github.com using token (GH_TOKEN)... The token in GH_TOKEN is invalid`. Ou seja, o token pré-configurado no sandbox estava inválido/expirado, e não havia como autenticar no GitHub a partir dali.

**Por que isso não foi um problema real**: mesmo que funcionasse, criar o repositório remoto diretamente do sandbox teria sido o próprio Claude fazendo a conexão com um serviço externo — o que vai contra o modelo de colaboração combinado. Então o caminho certo nunca foi "contornar" essa falha, e sim transferir o repositório para João e deixar a criação do remoto e o push por conta dele.

---

## 2. `git bundle` — como transferir um repositório inteiro como um único arquivo

Um `git bundle` é um arquivo que empacota o histórico completo de um repositório (todos os commits, autores, datas) de forma portátil — diferente de um `.zip`, que só pegaria o estado final dos arquivos e perderia o histórico.

```bash
git bundle create whatsapp-uniform-order-bot.bundle --all
git bundle verify whatsapp-uniform-order-bot.bundle
```

- `--all` inclui todas as referências (no caso, só a branch `main`).
- `verify` confirma que o bundle é válido e lista as referências nele contidas — nesta sessão, confirmou os 5 commits terminando em `fc6eee8`.

### 2.1. Tentativa de publicar o bundle como documento do Project (e por que não deu certo)

A primeira ideia foi salvar o `.bundle` como um doc no Project, para João baixar por ali. Isso falhou duas vezes:

1. O arquivo binário não foi aceito porque o caminho usado pela ferramenta de projeto não enxergava o arquivo da forma esperada.
2. Depois, convertendo o bundle para texto com `base64`, o doc foi recusado porque **contém bytes NUL**, que o armazenamento de documentos de texto do Project não aceita (um arquivo binário real, mesmo em base64, pode gerar sequências que o parser rejeita).

**Solução**: usar a ferramenta de envio de arquivo diretamente para o chat (em vez de um doc do Project), que aceita qualquer tipo de arquivo, binário incluso. O `.bundle` foi enviado assim, como um anexo normal de conversa.

---

## 3. Do lado do João: clonar o bundle como um repositório normal

```bash
git clone ~/Downloads/whatsapp-uniform-order-bot.bundle whatsapp-uniform-order-bot
cd whatsapp-uniform-order-bot
```

**Por que isso funciona**: para o Git, um bundle é só mais um tipo de "fonte" para clonar — tecnicamente equivalente a clonar de um repositório remoto. O clone recria a pasta com todo o histórico, e **automaticamente cria um remote chamado `origin` apontando para o próprio arquivo `.bundle`** (isso pegou a gente de surpresa mais adiante, na seção 4).

### 3.1. Confirmando o histórico

```bash
git log --oneline
```

Na primeira tentativa, essa tela não pareceu mostrar nada — mas era só o **pager** (`less`) exibindo a saída, identificável pelo indicador `(END)` no canto da tela. Pressionar `q` sai do pager e volta ao prompt normal. Depois de sair, `git status` e `git log --all --oneline` confirmaram os 5 commits intactos, árvore de trabalho limpa.

**Lição prática**: qualquer comando Git que abra uma tela de leitura (log, diff longo, etc.) entra num pager — ele não aceita novos comandos Git até você sair dele com `q`.

---

## 4. Trocando o `origin` do bundle pelo GitHub

Como o clone já tinha criado um `origin` (apontando para o `.bundle` local), não dava pra usar `git remote add origin <url>` — isso teria dado erro de "remote já existe". O comando certo:

```bash
git remote set-url origin https://github.com/joaofiilho/whatsapp-uniform-order-bot.git
git remote -v
```

`set-url` troca o endereço de um remote já existente, em vez de criar um novo. `git remote -v` confirmou a troca, mostrando a URL do GitHub tanto para `fetch` quanto para `push`.

---

## 5. Enviando o histórico para o GitHub

```bash
git push -u origin main
```

O `-u` (upstream) faz o Git lembrar que a branch `main` local corresponde à `main` do `origin` — nos próximos pushes, basta `git push`, sem repetir `origin main`.

**Resultado**: `* [new branch] main -> main` — os 5 commits chegaram ao GitHub com o histórico completo preservado (autores, datas, mensagens).

---

## 6. Por que o push não pediu Personal Access Token

A expectativa era que o GitHub pedisse usuário + Personal Access Token (já que senha direta não é mais aceita desde 2021). Isso não aconteceu, e a investigação revelou o motivo:

```bash
git config --get credential.helper        # vazio
git config --global --get credential.helper # vazio
gh auth status
```

```
github.com
  ✓ Logged in to github.com account joaofiilho (keyring)
  - Git operations protocol: https
  - Token scopes: 'gist', 'read:org', 'repo', 'workflow'
```

O **GitHub CLI (`gh`)** já estava autenticado na máquina do João (login anterior, guardado no keyring do sistema). Quando o `gh` faz login, ele registra automaticamente um credential helper para o Git usar essa mesma autenticação — por isso o `git push` funcionou sem pedir nada: a credencial já existia, só não através do `credential.helper` clássico do Git, e sim via integração do `gh`.

**Implicação prática**: não foi preciso gerar um Personal Access Token manual nesta sessão. Para operações futuras no GitHub (criar repositórios, abrir PRs), o próprio `gh` pode ser usado direto do terminal.

---

## 7. Estado final

- Repositório com histórico completo (5 commits) presente em três lugares: sandbox, GitHub (`github.com/joaofiilho/whatsapp-uniform-order-bot`) e máquina local do João.
- `origin` da máquina local aponta corretamente para o GitHub.
- Autenticação Git resolvida via `gh` (sem necessidade de token manual).
- Repositório no sandbox pode ser considerado encerrado — a partir daqui, o trabalho de código acontece na máquina local do João, com ele executando os comandos.

Com a ponte resolvida, a Camada 1 (webhook básico) pôde começar em um chat separado, já com o repositório pronto e sincronizado (ver `docs/camada1-webhook-manual.md`).
