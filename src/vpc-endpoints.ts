import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import { ENV } from "./config/env";

const provider = ENV.getAWSProvider();
const config = new pulumi.Config("ENV");
const region = config.get("region") || "us-east-1";

/**
 * VPC endpoints so ECS (in private subnet) can reach AWS APIs without using NAT.
 * - S3 (gateway): route table entry
 * - ECR API, ECR DKR, Secrets Manager, CloudWatch Logs (interface): ENIs in private subnets
 */
export function createVpcEndpoints(args: {
  vpcId: pulumi.Input<string>;
  privateSubnetIds: pulumi.Input<pulumi.Input<string>[]>;
  privateRouteTableId: pulumi.Input<string>;
}) {
  const endpointSecurityGroup = new aws.ec2.SecurityGroup(
    "vpc-endpoints",
    {
      vpcId: args.vpcId,
      description: "Allow HTTPS from VPC to VPC endpoints",
      ingress: [
        {
          protocol: "tcp",
          fromPort: 443,
          toPort: 443,
          cidrBlocks: ["10.0.0.0/16"],
          description: "HTTPS from VPC",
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
      tags: { Name: "ai-data-scientist-vpc-endpoints" },
    },
    { provider }
  );

  const serviceName = (service: string) => `com.amazonaws.${region}.${service}`;

  // S3 gateway endpoint (no NAT for S3 traffic)
  const s3Endpoint = new aws.ec2.VpcEndpoint(
    "s3",
    {
      vpcId: args.vpcId,
      serviceName: serviceName("s3"),
      routeTableIds: [args.privateRouteTableId],
      tags: { Name: "ai-data-scientist-s3-endpoint" },
    },
    { provider }
  );

  const interfaceEndpointProps = {
    vpcId: args.vpcId,
    vpcEndpointType: "Interface" as const,
    subnetIds: args.privateSubnetIds,
    securityGroupIds: [endpointSecurityGroup.id],
    privateDnsEnabled: true,
  };

  const ecrApiEndpoint = new aws.ec2.VpcEndpoint(
    "ecr-api",
    {
      ...interfaceEndpointProps,
      serviceName: serviceName("ecr.api"),
      tags: { Name: "ai-data-scientist-ecr-api" },
    },
    { provider }
  );

  const ecrDkrEndpoint = new aws.ec2.VpcEndpoint(
    "ecr-dkr",
    {
      ...interfaceEndpointProps,
      serviceName: serviceName("ecr.dkr"),
      tags: { Name: "ai-data-scientist-ecr-dkr" },
    },
    { provider }
  );

  const secretsManagerEndpoint = new aws.ec2.VpcEndpoint(
    "secretsmanager",
    {
      ...interfaceEndpointProps,
      serviceName: serviceName("secretsmanager"),
      tags: { Name: "ai-data-scientist-secretsmanager" },
    },
    { provider }
  );

  const logsEndpoint = new aws.ec2.VpcEndpoint(
    "logs",
    {
      ...interfaceEndpointProps,
      serviceName: serviceName("logs"),
      tags: { Name: "ai-data-scientist-logs" },
    },
    { provider }
  );

  return {
    s3Endpoint,
    ecrApiEndpoint,
    ecrDkrEndpoint,
    secretsManagerEndpoint,
    logsEndpoint,
  };
}
