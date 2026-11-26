# Repositório Docker privado que guarda as imagens do FlowCapture.
# O GitHub Actions publica aqui a cada push na main; o Cloud Run lê daqui.
resource "google_artifact_registry_repository" "flow_capture" {
  depends_on = [google_project_service.artifact_registry]

  location      = var.region
  repository_id = var.artifact_registry_repo_id
  format        = "DOCKER"
  description   = "Imagens do FlowCapture (chatbot WhatsApp de portfólio)."
}
