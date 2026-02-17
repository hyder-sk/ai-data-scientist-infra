import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import { ENV } from "./config/env";

const provider = ENV.getAWSProvider();

/**
 * RDS instance in private subnets for the AI Data Scientist backend.
 * ECS (Day 3) will connect using the same VPC; allow 5432 from private subnets.
 */
export function createRds(args: {
  vpcId: pulumi.Input<string>;
  privateSubnetIds: pulumi.Input<pulumi.Input<string>[]>;
  dbUsername: pulumi.Input<string>;
  dbPassword: pulumi.Input<string>;
}) {
  const subnetGroup = new aws.rds.SubnetGroup(
    "main",
    {
      subnetIds: args.privateSubnetIds,
      description: "Private subnets for AI Data Scientist RDS",
      tags: { Name: "ai-data-scientist-db-subnets" },
    },
    { provider }
  );

  const rdsSecurityGroup = new aws.ec2.SecurityGroup(
    "rds",
    {
      vpcId: args.vpcId,
      description: "Allow PostgreSQL from private subnets (ECS will run here)",
      ingress: [
        {
          protocol: "tcp",
          fromPort: 5432,
          toPort: 5432,
          cidrBlocks: ["10.0.10.0/24", "10.0.11.0/24"],
          description: "PostgreSQL from private subnets",
        },
      ],
      egress: [
        {
          protocol: "-1",
          fromPort: 0,
          toPort: 0,
          cidrBlocks: ["0.0.0.0/0"],
        },
      ],
      tags: { Name: "ai-data-scientist-rds-sg" },
    },
    { provider }
  );

  const dbInstance = new aws.rds.Instance(
    "main",
    {
      identifier: "ai-data-scientist-db",
      engine: "postgres",
      // Omit engineVersion to use RDS default for your region (e.g. 15.5 or 16.x)
      instanceClass: "db.t3.micro",
      allocatedStorage: 20,
      storageType: "gp2",
      dbName: "aids",
      username: args.dbUsername,
      password: args.dbPassword,
      dbSubnetGroupName: subnetGroup.name,
      vpcSecurityGroupIds: [rdsSecurityGroup.id],
      publiclyAccessible: false,
      skipFinalSnapshot: true,
      tags: { Name: "ai-data-scientist-rds" },
    },
    { provider }
  );

  return {
    subnetGroup,
    rdsSecurityGroup,
    dbInstance,
    endpoint: dbInstance.endpoint,
    address: dbInstance.address,
    port: dbInstance.port,
  };
}
