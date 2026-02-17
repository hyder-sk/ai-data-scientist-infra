import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import { ENV } from "./config/env";

const provider = ENV.getAWSProvider();

/**
 * Bastion (jump) host in a public subnet. Use SSH tunnel to connect to RDS from your laptop:
 *   ssh -i your-key.pem -L 5432:<rds-endpoint>:5432 ec2-user@<bastion-public-ip>
 * Then connect your DB client to host=localhost port=5432.
 *
 * Requires: pulumi config set keyPairName "your-ec2-key-name"
 */
export function createBastion(args: {
  vpcId: pulumi.Input<string>;
  publicSubnetId: pulumi.Input<string>;
  rdsSecurityGroupId: pulumi.Input<string>;
  keyPairName: pulumi.Input<string>;
}) {
  const bastionSg = new aws.ec2.SecurityGroup(
    "bastion",
    {
      vpcId: args.vpcId,
      description: "Bastion host - SSH from anywhere, outbound to RDS",
      ingress: [
        {
          protocol: "tcp",
          fromPort: 22,
          toPort: 22,
          cidrBlocks: ["0.0.0.0/0"],
          description: "SSH",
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
      tags: { Name: "ai-data-scientist-bastion-sg" },
    },
    { provider }
  );

  // Allow bastion to reach RDS on 5432
  new aws.ec2.SecurityGroupRule(
    "rds-from-bastion",
    {
      type: "ingress",
      securityGroupId: args.rdsSecurityGroupId,
      fromPort: 5432,
      toPort: 5432,
      protocol: "tcp",
      sourceSecurityGroupId: bastionSg.id,
      description: "PostgreSQL from bastion",
    },
    { provider }
  );

  const ami = aws.ec2.getAmi(
    {
      mostRecent: true,
      owners: ["amazon"],
      filters: [
        { name: "name", values: ["amzn2-ami-hvm-*-x86_64-gp2"] },
        { name: "virtualization-type", values: ["hvm"] },
      ],
    },
    { provider }
  );

  const bastion = new aws.ec2.Instance(
    "bastion",
    {
      ami: ami.then((a) => a.id),
      instanceType: "t3.micro",
      subnetId: args.publicSubnetId,
      vpcSecurityGroupIds: [bastionSg.id],
      keyName: args.keyPairName,
      associatePublicIpAddress: true,
      tags: { Name: "ai-data-scientist-bastion" },
    },
    { provider }
  );

  return {
    bastion,
    bastionPublicIp: bastion.publicIp,
    bastionSecurityGroup: bastionSg,
  };
}
