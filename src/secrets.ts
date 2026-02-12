import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import { ENV } from "./config/env";

const provider = ENV.getAWSProvider();

/**
 * Secrets Manager secret for RDS credentials.
 * Set DB password with: pulumi config set dbPassword "your-password" --secret
 */
export function createDbSecret(args: {
  dbPassword: pulumi.Input<string>;
  dbUsername?: string;
}) {
  const username = args.dbUsername ?? "postgres";
  const secretString = pulumi
    .output(args.dbPassword)
    .apply((password) =>
      JSON.stringify({ username, password })
    );

  const secret = new aws.secretsmanager.Secret(
    "db-credentials",
    {
      name: "ai-data-scientist/db-credentials",
      description: "RDS credentials for AI Data Scientist",
      tags: { Name: "ai-data-scientist-db-secret" },
    },
    { provider }
  );

  const version = new aws.secretsmanager.SecretVersion(
    "db-credentials-version",
    {
      secretId: secret.id,
      secretString,
    },
    { provider }
  );

  return {
    secret,
    secretArn: secret.arn,
    secretVersion: version,
  };
}
