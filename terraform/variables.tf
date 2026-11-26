variable "project_id" {
  description = "ID do projeto GCP onde o FlowCapture será implantado."
  type        = string
}

variable "region" {
  description = "Região do Cloud Run e do Artifact Registry."
  type        = string
  default     = "us-central1"
}

variable "service_name" {
  description = "Nome do serviço no Cloud Run."
  type        = string
  default     = "flow-capture"
}

variable "artifact_registry_repo_id" {
  description = "ID do repositório Docker no Artifact Registry."
  type        = string
  default     = "flow-capture"
}

variable "github_repo" {
  description = "Repositório GitHub autorizado a assumir a identidade via Workload Identity Federation, no formato owner/repo."
  type        = string
  default     = "joaofiilho/flow-capture"
}
