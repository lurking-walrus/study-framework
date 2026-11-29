output "assets_bucket_name" {
  description = "aws s3 sync .open-next/assets s3://<this>"
  value       = module.edge.assets_bucket_name
}

output "distribution_id" {
  description = "aws cloudfront create-invalidation --distribution-id <this>"
  value       = module.edge.distribution_id
}

output "distribution_domain_name" {
  description = "The *.cloudfront.net host: test here before DNS moves."
  value       = module.edge.distribution_domain_name
}

output "asset_path_patterns" {
  description = "Paths CloudFront serves from S3."
  value       = module.edge.asset_path_patterns
}
