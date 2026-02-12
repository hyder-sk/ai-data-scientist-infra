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
# Day 2: set DB password for RDS and Secrets Manager
pulumi config set dbPassword "your-secure-password" --secret
# Optional: bastion to connect to RDS from your laptop (use an existing EC2 key pair name)
pulumi config set keyPairName "your-ec2-key-name"
pulumi preview
pulumi up
```

## Day 2 — VPC endpoints, RDS, Secrets

- **VPC endpoints**: S3 (gateway), ECR API, ECR DKR, Secrets Manager, CloudWatch Logs — so ECS can pull images and read secrets without NAT.
- **RDS**: PostgreSQL in private subnets; security group allows 5432 from private subnets.
- **Secrets Manager**: DB credentials stored at `ai-data-scientist/db-credentials` (JSON: `username`, `password`).

## Bastion (connect to RDS from your laptop)

RDS is in a private subnet and has no public IP. To use a DB client from your machine:

1. Create an **EC2 key pair** in the AWS console (EC2 → Key Pairs) and download the `.pem` file.
2. Set the key name: `pulumi config set keyPairName "your-key-name"`, then `pulumi up`.
3. Get the bastion IP: `pulumi stack output bastionPublicIp`, and the RDS host: `pulumi stack output rdsAddress`.
4. SSH tunnel (run in a terminal, keep it open):
   ```bash
   ssh -i /path/to/your-key.pem -L 5432:$(pulumi stack output rdsAddress):5432 ec2-user@$(pulumi stack output bastionPublicIp)
   ```
5. In your DB client (DBeaver, psql, etc.), connect to **host=localhost, port=5432**, dbname=aids, user=postgres, password=your-db-password.

If you don’t set `keyPairName`, the bastion is not created.

## Stack outputs

| Output           | Description                          |
|------------------|--------------------------------------|
| `vpcId`          | VPC ID                               |
| `publicSubnetIds`| Public subnet IDs (for ALB)          |
| `privateSubnetIds` | Private subnet IDs (ECS, RDS)      |
| `dbSecretArn`    | Secrets Manager ARN for DB credentials |
| `rdsEndpoint`    | RDS endpoint (host:port)             |
| `rdsAddress`     | RDS hostname                         |
| `rdsPort`        | RDS port (5432)                      |
| `bastionPublicIp`| Bastion public IP (if keyPairName set) |

```bash
pulumi stack output
```

## Project layout

```
src/
  index.ts         # Stack entry; wires components and exports outputs
  vpc.ts           # VPC, subnets, IGW, NAT Gateway
  vpc-endpoints.ts # S3, ECR, Secrets Manager, CloudWatch Logs endpoints
  rds.ts           # RDS instance, subnet group, security group
  secrets.ts       # Secrets Manager secret for DB credentials
  bastion.ts       # Optional bastion EC2 for SSH tunnel to RDS
  config/
    env.ts         # AWS provider from Pulumi config (ENV namespace)
```
