import * as pulumi from "@pulumi/pulumi";
import { createVpc } from "./vpc";
import { createVpcEndpoints } from "./vpc-endpoints";
import { createDbSecret } from "./secrets";
import { createRds } from "./rds";
import { createBastion } from "./bastion";
import { ENV } from "./config/env";

const config = new pulumi.Config();

// --- Day 1: VPC and subnets ---
const vpc = createVpc();

// --- Day 2: VPC endpoints ---
createVpcEndpoints({
  vpcId: vpc.vpcId,
  privateSubnetIds: vpc.privateSubnetIds,
  privateRouteTableId: vpc.privateRouteTableId,
});

// --- Day 2: DB secret (set with: pulumi config set dbPassword "xxx" --secret) ---
const dbPassword = ENV.DBPassword;
const dbSecret = createDbSecret({ dbPassword });

// --- Day 2: RDS ---
const rds = createRds({
  vpcId: vpc.vpcId,
  privateSubnetIds: vpc.privateSubnetIds,
  dbUsername: "postgres",
  dbPassword,
});

// --- Bastion: SSH tunnel to RDS from your laptop (set keyPairName: your EC2 key name) ---
const bastion = ENV.KeyPairName
  ? createBastion({
      vpcId: vpc.vpcId,
      publicSubnetId: vpc.publicSubnetIds[0],
      rdsSecurityGroupId: rds.rdsSecurityGroup.id,
      keyPairName: ENV.KeyPairName,
    })
  : undefined;

// --- Outputs ---
export const vpcId = vpc.vpcId;
export const publicSubnetIds = vpc.publicSubnetIds;
export const privateSubnetIds = vpc.privateSubnetIds;
export const dbSecretArn = dbSecret.secretArn;
export const rdsEndpoint = rds.endpoint;
export const rdsAddress = rds.address;
export const rdsPort = rds.port;
export const bastionPublicIp = bastion?.bastionPublicIp;
