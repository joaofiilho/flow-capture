# Infraestrutura FlowCapture — GCP Cloud Run

Define: Artifact Registry (imagens Docker), Cloud Run (serviço), Secret Manager (segredos vazios) e Workload Identity Federation (autenticação do GitHub Actions sem chave JSON).

## O que o Terraform NÃO faz (de propósito)

- Não preenche os valores dos segredos (`WHATSAPP_TOKEN`, `WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) — isso é manual, pelo autor.
- Não cria o projeto GCP nem habilita billing — precisa existir antes.
- Não faz o primeiro `terraform apply` — isso é manual, pelo autor, autenticado com as próprias credenciais.

Nada aqui é executado automaticamente a partir do chat/Claude Code — é código para o autor revisar e aplicar ele mesmo.

## Passo a passo (manual, executado pelo autor)

1. **Projeto GCP com billing ativo.** Anotar o `project_id`.
2. **Autenticar o `gcloud` localmente**: `gcloud auth application-default login`.
3. **Aplicar o Terraform**:
   ```bash
   cd terraform
   terraform init
   terraform apply -var="project_id=SEU_PROJECT_ID"
   ```
4. **Preencher os segredos** (valores reais, nunca no código):
   ```bash
   echo -n "TOKEN_REAL_DA_META" | gcloud secrets versions add flow-capture-whatsapp-token --data-file=-
   echo -n "SEU_VERIFY_TOKEN"   | gcloud secrets versions add flow-capture-webhook-verify-token --data-file=-
   echo -n "134120525854718"    | gcloud secrets versions add flow-capture-whatsapp-phone-number-id --data-file=-
   ```
5. **Configurar os secrets do repositório no GitHub** (Settings → Secrets and variables → Actions), usando os outputs do `terraform apply`:
   - `GCP_PROJECT_ID`
   - `GCP_WORKLOAD_IDENTITY_PROVIDER` (output `github_actions_workload_identity_provider`)
   - `GCP_SERVICE_ACCOUNT` (output `github_actions_service_account`)
   - `GCP_REGION` (ex.: `us-central1`)
6. **Push na `main`** — o workflow `.github/workflows/deploy.yml` builda a imagem, publica no Artifact Registry e atualiza o Cloud Run.
7. **Atualizar o webhook na Meta** com a URL do output `cloud_run_url` + `/webhook` (substitui o endereço do ngrok).

## Por que não tem Cloud SQL ainda

A Camada 5 (persistência em banco) ainda não foi implementada no código — adicionar Cloud SQL agora seria infraestrutura sem uso real. Entra quando essa camada chegar.
