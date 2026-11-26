output "cloud_run_url" {
  description = "URL pública do serviço — é essa URL + /webhook que vai no painel da Meta."
  value       = google_cloud_run_v2_service.flow_capture.uri
}

output "artifact_registry_repo" {
  description = "Caminho do repositório Docker — usado pelo GitHub Actions para taguear a imagem."
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${var.artifact_registry_repo_id}"
}

output "github_actions_service_account" {
  description = "Email da service account que o GitHub Actions assume — vai no secret GCP_SERVICE_ACCOUNT do repositório."
  value       = google_service_account.github_deployer.email
}

output "github_actions_workload_identity_provider" {
  description = "Nome completo do provider — vai no secret GCP_WORKLOAD_IDENTITY_PROVIDER do repositório."
  value       = google_iam_workload_identity_pool_provider.github.name
}
