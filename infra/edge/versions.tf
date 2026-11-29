terraform {
  # use_lockfile (S3-native state locking) needs OpenTofu 1.10.
  required_version = ">= 1.10.0"

  # The bucket is created once by an owner session (docs in the PR that added
  # this root); the deploy role's app-edge grant reaches only this name.
  backend "s3" {
    bucket       = "crapstudy-tofu-state-410536315347"
    key          = "edge/terraform.tfstate"
    region       = "us-west-2"
    encrypt      = true
    use_lockfile = true
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region              = "us-west-2"
  allowed_account_ids = ["410536315347"] # Lurking Walrus, never Secondary
}

# CloudFront reads certificates only from us-east-1.
provider "aws" {
  alias               = "us_east_1"
  region              = "us-east-1"
  allowed_account_ids = ["410536315347"]
}

# Reads CLOUDFLARE_API_TOKEN from the environment. CI maps the org secret
# CLOUDFLARE_DNS_API_TOKEN (DNS:Edit only) onto it; never the repo's own
# Worker-capable CLOUDFLARE_API_TOKEN.
provider "cloudflare" {}
