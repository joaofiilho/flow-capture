# Os segredos são criados aqui VAZIOS — o Terraform só reserva o "espaço".
# Os valores reais (token da Meta, verify token, phone number id) são
# preenchidos manualmente pelo autor via `gcloud secrets versions add`,
# nunca pelo Terraform nem commitados no código. Ver terraform/README.md.

resource "google_secret_manager_secret" "whatsapp_token" {
  depends_on = [google_project_service.secret_manager]
  secret_id  = "flow-capture-whatsapp-token"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret" "webhook_verify_token" {
  depends_on = [google_project_service.secret_manager]
  secret_id  = "flow-capture-webhook-verify-token"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret" "whatsapp_phone_number_id" {
  depends_on = [google_project_service.secret_manager]
  secret_id  = "flow-capture-whatsapp-phone-number-id"

  replication {
    auto {}
  }
}

# Permite que a identidade do próprio Cloud Run (service account padrão
# de computação) leia os segredos em runtime.
data "google_project" "current" {}

locals {
  cloud_run_runtime_sa = "serviceAccount:${data.google_project.current.number}-compute@developer.gserviceaccount.com"
}

resource "google_secret_manager_secret_iam_member" "whatsapp_token_access" {
  secret_id = google_secret_manager_secret.whatsapp_token.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = local.cloud_run_runtime_sa
}

resource "google_secret_manager_secret_iam_member" "webhook_verify_token_access" {
  secret_id = google_secret_manager_secret.webhook_verify_token.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = local.cloud_run_runtime_sa
}

resource "google_secret_manager_secret_iam_member" "whatsapp_phone_number_id_access" {
  secret_id = google_secret_manager_secret.whatsapp_phone_number_id.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = local.cloud_run_runtime_sa
}
