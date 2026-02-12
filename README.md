# AI Data Scientist — Infrastructure (Pulumi)

AWS infrastructure only (no backend app). Backend lives in a separate repo.

## Day 1 — VPC and subnets

- **VPC**: `10.0.0.0/16`
- **Public subnets**: ALB, NAT Gateway (2 AZs)
- **Private subnets**: ECS, RDS (2 AZs)
- **NAT Gateway**: outbound internet for ECS (e.g. OpenAI API)

## Prerequisites

- Node.js 18+
- [Pulumi CLI](https://www.pulumi.com/docs/install/)
- AWS CLI configured (`aws configure`)

## Quick start

```bash
npm install
pulumi stack select dev   # or: pulumi stack init dev
pulumi config set aws:region us-east-1   # if not set in Pulumi.dev.yaml
pulumi preview
pulumi up
```

## Stack outputs (Day 1)

| Output           | Description                    |
|------------------|--------------------------------|
| `vpcId`          | VPC ID                         |
| `publicSubnetIds`| Public subnet IDs (for ALB)    |
| `privateSubnetIds` | Private subnet IDs (ECS, RDS) |

```bash
pulumi stack output
```

## Project layout

```
src/
  index.ts   # Stack entry; wires components and exports outputs
  vpc.ts     # VPC, subnets, IGW, NAT Gateway
```
