/// <reference path="./.sst/platform/config.d.ts" />

const optionalSecret = (name: string) => new sst.Secret(name, "");

/**
 * Custom domain (study.uresu.com, with study.uresu.app redirecting to it), off
 * until cutover. Both names are Cloudflare Worker custom domains today, and
 * Cloudflare refuses a CNAME on a name a Worker holds, so a deploy that tried
 * to create the records would fail or take the hostnames down. Set
 * EDGE_CUSTOM_DOMAIN=true (CI: repo variable AWS_EDGE_DNS_CUTOVER) only after
 * the Worker's custom domains are removed, and leave it set: dropping it
 * would delete the records and the Cloudflare provider.
 */
const customDomain = process.env.EDGE_CUSTOM_DOMAIN === "true";

export default $config({
	app(input) {
		return {
			name: "crapstudy",
			home: "aws",
			protect: input?.stage === "production",
			removal: input?.stage === "production" ? "retain" : "remove",
			providers: {
				aws: {
					region: "us-west-2",
				},
				// DNS stays on Cloudflare. Needs CLOUDFLARE_API_TOKEN (CI feeds it from
				// the org secret CLOUDFLARE_DNS_API_TOKEN) and, for the per-zone lookup
				// below, CLOUDFLARE_DEFAULT_ACCOUNT_ID.
				...(customDomain ? { cloudflare: "6.19.0" } : {}),
			},
		};
	},
	async run() {
		// Every IAM role SST creates (server, image optimizer, revalidation,
		// edge) carries the account's workload boundary, so a runtime role can
		// never use IAM, Organizations, SSO or billing APIs even if its own
		// policy is widened. The boundary lives in Lurking Walrus
		// (410536315347), where this app deploys. It is also what the scoped
		// replacement for crapstudy-github-deploy's AdministratorAccess requires
		// before it can create roles (Lurking-Walrus/gh-automation-private#31,
		// docs/AWS-SST-PERMISSIONS-BOUNDARY.md there).
		$transform(aws.iam.Role, (args) => {
			args.permissionsBoundary = "arn:aws:iam::410536315347:policy/applications-workload-boundary";
		});

		const databaseUrl = new sst.Secret("DatabaseUrl");
		const betterAuthSecret = new sst.Secret("BetterAuthSecret");
		// Non-production stages still read the AppUrl secret (default localhost).
		// Production is pinned to the org-standard app host, so a stale secret
		// (the old crapstudy.com value) can never reach a production build.
		const appUrl = new sst.Secret("AppUrl", "http://localhost:3000");
		const publicAppUrl = $app.stage === "production" ? "https://study.uresu.com" : appUrl.value;
		const googleClientId = optionalSecret("GoogleClientId");
		const googleClientSecret = optionalSecret("GoogleClientSecret");
		const appleClientId = optionalSecret("AppleClientId");
		const appleClientSecret = optionalSecret("AppleClientSecret");
		const emailFrom = optionalSecret("EmailFrom");
		const stripeSecretKey = optionalSecret("StripeSecretKey");
		const stripeWebhookSigningSecret = optionalSecret("StripeWebhookSigningSecret");
		const stripePublishableKey = optionalSecret("StripePublishableKey");
		const stripePriceId = optionalSecret("StripePriceId");
		const anthropicApiKey = optionalSecret("AnthropicApiKey");

		const web = new sst.aws.Nextjs("Web", {
			// No `zone`: the two names live in different Cloudflare zones
			// (uresu.com, uresu.app), so the adapter looks each one up. SST also
			// creates the us-east-1 ACM certificate and CAA records for amazonaws.com
			// at each zone apex.
			domain:
				customDomain && $app.stage === "production"
					? {
							name: "study.uresu.com",
							redirects: ["study.uresu.app"],
							dns: sst.cloudflare.dns(),
						}
					: undefined,
			environment: {
				DATABASE_URL: databaseUrl.value,
				BETTER_AUTH_SECRET: betterAuthSecret.value,
				GOOGLE_CLIENT_ID: googleClientId.value,
				GOOGLE_CLIENT_SECRET: googleClientSecret.value,
				APPLE_CLIENT_ID: appleClientId.value,
				APPLE_CLIENT_SECRET: appleClientSecret.value,
				// AWS_REGION is deliberately NOT passed here. It is a Lambda-reserved
				// environment variable, and Lambda rejects any function configuration
				// that sets one — that fails the whole deploy rather than degrading.
				// src/env.ts marks it optional, and the AWS SDK's default provider
				// chain already resolves the region inside the execution environment,
				// so SES sends correctly without it.
				EMAIL_FROM: emailFrom.value,
				STRIPE_SECRET_KEY: stripeSecretKey.value,
				STRIPE_WEBHOOK_SIGNING_SECRET: stripeWebhookSigningSecret.value,
				ANTHROPIC_API_KEY: anthropicApiKey.value,
				// Abuse-control caps (src/lib/study-eval/quota.ts). Non-secret —
				// mirrors the defaults in src/env.ts; bump here if the defaults
				// ever need to differ per deployed stage.
				AI_FREE_EVALS_PER_MONTH: "3",
				AI_PRO_EVALS_PER_MONTH: "100",
				AI_GLOBAL_MONTHLY_TOKEN_CAP: "1000000",
				NEXT_PUBLIC_APP_URL: publicAppUrl,
				NEXT_PUBLIC_GOOGLE_ENABLED: "false",
				NEXT_PUBLIC_APPLE_ENABLED: "false",
				NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: stripePublishableKey.value,
				NEXT_PUBLIC_STRIPE_PRICE_ID: stripePriceId.value,
			},
			permissions: [
				{
					actions: ["ses:SendEmail"],
					resources: ["*"],
				},
			],
			protection: "oac-with-edge-signing",
			server: {
				architecture: "arm64",
				runtime: "nodejs24.x",
			},
			warm: 0,
			transform: {
				server: {
					logging: { retention: "1 week" },
				},
				imageOptimizer: {
					logging: { retention: "1 week" },
				},
				revalidationEventsSubscriber: {
					logging: { retention: "1 week" },
				},
				revalidationSeeder: {
					logging: { retention: "1 week" },
				},
			},
		});

		return {
			url: web.url,
		};
	},
});
