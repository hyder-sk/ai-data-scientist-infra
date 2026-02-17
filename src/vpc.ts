import * as aws from "@pulumi/aws";
import { ENV } from "./config/env";


const provider = ENV.getAWSProvider();

const availabilityZones = aws.getAvailabilityZones({
  state: "available",
}, { provider });

/**
 * VPC and networking for AI Data Scientist infra.
 * - Public subnets: ALB (Day 4)
 * - Private subnets: ECS tasks, RDS (Day 2+)
 * - NAT Gateway: outbound internet for ECS (e.g. OpenAI API)
 */
export function createVpc() {
  const vpc = new aws.ec2.Vpc("main", {
    cidrBlock: "10.0.0.0/16",
    enableDnsHostnames: true,
    enableDnsSupport: true,
    tags: {
      Name: "ai-data-scientist-vpc",
      Project: "ai-data-scientist-infra",
    },

  }, { provider });

  const igw = new aws.ec2.InternetGateway("main", {
    vpcId: vpc.id,
    tags: { Name: "ai-data-scientist-igw" },
  }, { provider });

  // Public subnets (for ALB, NAT Gateway)
  const publicSubnet1 = new aws.ec2.Subnet("public-1", {
    vpcId: vpc.id,
    cidrBlock: "10.0.1.0/24",
    availabilityZone: availabilityZones.then((az) => az.names[0]),
    mapPublicIpOnLaunch: true,
    tags: { Name: "ai-data-scientist-public-1" },
  }, { provider });

  const publicSubnet2 = new aws.ec2.Subnet("public-2", {
    vpcId: vpc.id,
    cidrBlock: "10.0.2.0/24",
    availabilityZone: availabilityZones.then((az) => az.names[1]),
    mapPublicIpOnLaunch: true,
    tags: { Name: "ai-data-scientist-public-2" },
  }, { provider });

  const publicRouteTable = new aws.ec2.RouteTable("public", {
    vpcId: vpc.id,
    routes: [
      {
        cidrBlock: "0.0.0.0/0",
        gatewayId: igw.id,
      },
    ],
    tags: { Name: "ai-data-scientist-public-rt" },
  }, { provider });

  new aws.ec2.RouteTableAssociation("public-1", {
    subnetId: publicSubnet1.id,
    routeTableId: publicRouteTable.id,
  }, { provider });
  new aws.ec2.RouteTableAssociation("public-2", {
    subnetId: publicSubnet2.id,
    routeTableId: publicRouteTable.id,
  }, { provider });

  // NAT Gateway (in first public subnet) for private subnet outbound traffic
  const natEip = new aws.ec2.Eip("nat", {
    domain: "vpc",
    tags: { Name: "ai-data-scientist-nat-eip" },
  }, { provider });

  const natGateway = new aws.ec2.NatGateway("main", {
    subnetId: publicSubnet1.id,
    allocationId: natEip.allocationId,
    tags: { Name: "ai-data-scientist-nat" },
  }, { provider });

  // Private subnets (for ECS, RDS)
  const privateSubnet1 = new aws.ec2.Subnet("private-1", {
    vpcId: vpc.id,
    cidrBlock: "10.0.10.0/24",
    availabilityZone: availabilityZones.then((az) => az.names[0]),
    mapPublicIpOnLaunch: false,
    tags: { Name: "ai-data-scientist-private-1" },
  }, { provider });

  const privateSubnet2 = new aws.ec2.Subnet("private-2", {
    vpcId: vpc.id,
    cidrBlock: "10.0.11.0/24",
    availabilityZone: availabilityZones.then((az) => az.names[1]),
    mapPublicIpOnLaunch: false,
    tags: { Name: "ai-data-scientist-private-2" },
  }, { provider });

  const privateRouteTable = new aws.ec2.RouteTable("private", {
    vpcId: vpc.id,
    routes: [
      {
        cidrBlock: "0.0.0.0/0",
        natGatewayId: natGateway.id,
      },
    ],
    tags: { Name: "ai-data-scientist-private-rt" },
  }, { provider });

  new aws.ec2.RouteTableAssociation("private-1", {
    subnetId: privateSubnet1.id,
    routeTableId: privateRouteTable.id,
  }, { provider });
  new aws.ec2.RouteTableAssociation("private-2", {
    subnetId: privateSubnet2.id,
    routeTableId: privateRouteTable.id,
  }, { provider });

  return {
    vpc,
    vpcId: vpc.id,
    publicSubnetIds: [publicSubnet1.id, publicSubnet2.id],
    privateSubnetIds: [privateSubnet1.id, privateSubnet2.id],
    privateRouteTableId: privateRouteTable.id,
    publicSubnets: [publicSubnet1, publicSubnet2],
    privateSubnets: [privateSubnet1, privateSubnet2],
  };
}
