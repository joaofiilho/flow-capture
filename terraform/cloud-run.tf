# Serviço Cloud Run do FlowCapture.
#
# O campo `image` aponta para um placeholder público na criação inicial
# via Terraform. A partir do primeiro deploy pelo GitHub Actions, a imagem
# real passa a ser gerenciada pelo workflow (`gcloud run deploy --image=...`);
# o `lifecycle.ignore_changes` abaixo evita que um `terraform apply` futuro
# reverta a imagem publicada pelo CI para o placeholder.
resource "google_cloud_run_v2_service" "flow_capture" {
  depends_on = [google_project_service.run]

  name     = var.service_name
  location = var.region

  template {
    containers {
      image = "us-docker.pkg.dev/cloudrun/container/hello"

      ports {
        container_port = 3000
      }

      env {
        name = "WHATSAPP_TOKEN"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.whatsapp_token.secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "WEBHOOK_VERIFY_TOKEN"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.webhook_verify_token.secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "WHATSAPP_PHONE_NUMBER_ID"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.whatsapp_phone_number_id.secret_id
            version = "latest"
          }
        }
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "256Mi"
        }
      }
    }

    scaling {
      min_instance_count = 0
      max_instance_count = 2
    }
  }

  lifecycle {
    ignore_changes = [template[0].containers[0].image]
  }
}

# Permite chamadas públicas (a Meta precisa alcançar o endpoint sem autenticação).
resource "google_cloud_run_v2_service_iam_member" "public_invoker" {
  name     = google_cloud_run_v2_service.flow_capture.name
  location = google_cloud_run_v2_service.flow_capture.location
  role     = "roles/run.invoker"
  member   = "allUsers"
}
