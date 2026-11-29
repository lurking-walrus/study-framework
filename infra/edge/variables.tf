variable "cloudflare_zone_id_uresu_com" {
  description = "Cloudflare zone id of uresu.com. CI: repo variable CLOUDFLARE_ZONE_ID_URESU_COM."
  type        = string
}

variable "cloudflare_zone_id_uresu_app" {
  description = "Cloudflare zone id of uresu.app. CI: repo variable CLOUDFLARE_ZONE_ID_URESU_APP."
  type        = string
}

variable "dns_cutover" {
  description = <<-EOT
    false (the default): create only the certificate-validation CNAMEs and
    leave study.uresu.com and study.uresu.app on the Worker. true: also create
    the host CNAMEs. Cloudflare refuses a CNAME on a name a Worker custom
    domain still holds, so set it only after both custom domains are removed
    from the `crapstudy-edge` Worker. CI: repo variable AWS_EDGE_DNS_CUTOVER
    ('true' to cut over).
  EOT
  type        = bool
  default     = false
}

variable "api_origin_domain" {
  description = <<-EOT
    The execute-api host of the HTTP API named `crapstudy-edge` (no scheme),
    the Worker's origin. That API ($default route, AWS_PROXY, payload 2.0) was
    created by hand on 2026-08-23 and is not in any repository: it targets the
    SST-deployed server function crapstudy-production-WebServerUswest2Function-*
    and carries the lambda:InvokeFunction permission `apigw-crapstudy-edge`.
    Read it with
    `aws apigatewayv2 get-apis --query "Items[?Name=='crapstudy-edge']"`.
  EOT
  type        = string
  default     = "46c3ytopb2.execute-api.us-west-2.amazonaws.com"
}
