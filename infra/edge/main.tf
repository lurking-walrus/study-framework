# The study app's AWS edge: CloudFront in front of the OpenNext server Lambda
# (via the HTTP API named `crapstudy-edge`), replacing the `crapstudy-edge`
# Cloudflare Worker. Cloudflare keeps only DNS (DNS-only CNAMEs).
#
# sst.config.ts still deploys the Lambda, the ISR table/queue and SST's own
# assets bucket. See the PR that added this root for what that means for
# `sst.aws.Nextjs`'s own CloudFront distribution.
#
# TODO: bump to the merge commit once .github-private#393 merges
module "edge" {
  source = "git::https://github.com/lurking-walrus/.github-private.git//infra/modules/app-edge?ref=f47bde5893af6b7351ba01ea2b06fa4fd157f07d"

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  # The deploy-role key: the role is crapstudy-github-deploy.
  app = "crapstudy"

  # aliases[0] is the primary (certificate name, redirect target). The other
  # host the Worker serves today stays as an alias that 301s to it. NOTE: today
  # study.uresu.com redirects to study.uresu.app; this reverses that.
  aliases          = ["study.uresu.com", "study.uresu.app"]
  redirect_aliases = ["study.uresu.app"]
  dns_zone_ids = {
    "study.uresu.com" = var.cloudflare_zone_id_uresu_com
    "study.uresu.app" = var.cloudflare_zone_id_uresu_app
  }

  # Host CNAMEs only at cutover (see var.dns_cutover).
  create_host_records = var.dns_cutover

  api_origin_domain = var.api_origin_domain

  # The app does not check an x-origin-verify header, so none is sent.

  # CachingDisabled would also turn compression off, and API Gateway does not
  # compress. See the module README, "Behaviors".
  compress_dynamic_responses = true

  # Top-level entries of .open-next/assets besides _next/ that viewers
  # request: src/app/favicon.ico (BUILD_ID is also there; nothing fetches it).
  extra_asset_path_patterns = ["/favicon.ico"]
}
