import * as pulumi from "@pulumi/pulumi";
import { createVpc } from "./vpc";

// --- Day 1: VPC and subnets ---
const vpc = createVpc();

export const vpcId = vpc.vpcId;
export const publicSubnetIds = vpc.publicSubnetIds;
export const privateSubnetIds = vpc.privateSubnetIds;
