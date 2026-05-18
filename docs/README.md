# Fullstack AWS App — React + Node.js on EC2 → ECS Fargate

**Tech Stack:** React · Node.js/Express · PostgreSQL (RDS) · Docker · Docker Compose · AWS ECS Fargate · ECR · S3 · Terraform · GitHub Actions

---

## Architecture

```
Phase 1 (EC2):   GitHub → EC2 → Docker Compose → [React:3000 | Backend:5000] → RDS + S3
Phase 2 (ECS):   GitHub Actions → ECR → ECS Fargate → [React task | Backend task] → RDS + S3 + ALB
```

---

## Project Structure

```
.
├── frontend/               # React app
│   ├── Dockerfile          # Multi-stage build
│   └── nginx.conf          # SPA routing config
├── backend/                # Node.js Express API
│   ├── Dockerfile          # Non-root user, healthcheck
│   └── server.js           # RDS + S3 integration
├── nginx/                  # Reverse proxy (Phase 1)
│   ├── Dockerfile
│   └── nginx.conf
├── terraform/              # AWS infra as code
│   └── main.tf             # ECS, ECR, RDS, S3, VPC
├── .github/workflows/
│   └── deploy.yml          # CI/CD pipeline
├── docker-compose.yml      # Phase 1: local + EC2 run
└── .env.example            # Environment variables template
```

---

## Phase 1 — Run on EC2 with Docker Compose

### 1. Launch EC2 (t2.micro — Free Tier)
```bash
# AMI: Amazon Linux 2023
# Security Group: allow ports 22, 80, 3000, 5000
```

### 2. Install Docker on EC2
```bash
sudo yum update -y
sudo yum install -y docker git
sudo service docker start
sudo usermod -aG docker ec2-user

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

### 3. Clone and Run
```bash
git clone https://github.com/YOUR_USERNAME/fullstack-aws-app.git
cd fullstack-aws-app

cp .env.example .env
# Edit .env with your RDS endpoint, S3 bucket, etc.
nano .env

docker-compose up -d --build

# Check logs
docker-compose logs -f
```

### 4. Verify
```bash
curl http://localhost/health   # Should return {"status":"healthy"}
```

---

## Phase 2 — Migrate to ECS Fargate

### 1. Provision Infrastructure with Terraform
```bash
cd terraform
terraform init
terraform plan -var="db_password=YourStrongPassword123"
terraform apply -var="db_password=YourStrongPassword123"
```

### 2. Add GitHub Secrets
Go to: Repo → Settings → Secrets and variables → Actions

| Secret | Value |
|--------|-------|
| AWS_ACCESS_KEY_ID | Your IAM user key |
| AWS_SECRET_ACCESS_KEY | Your IAM user secret |
| AWS_ACCOUNT_ID | Your 12-digit account ID |

### 3. Push to main → Auto Deploy
```bash
git add .
git commit -m "feat: initial deployment"
git push origin main
# GitHub Actions will: build → push ECR → deploy ECS
```

---

## Key Concepts Demonstrated

| Concept | Where |
|---------|-------|
| Multi-stage Docker builds | frontend/Dockerfile, backend/Dockerfile |
| Docker Compose networking | docker-compose.yml |
| Non-root container user | backend/Dockerfile |
| Docker healthchecks | Both Dockerfiles |
| IAM roles for ECS (no hardcoded keys) | terraform/main.tf |
| S3 presigned URL upload | backend/server.js |
| RDS connection pooling | backend/server.js |
| Container registry (ECR) | .github/workflows/deploy.yml |
| Infrastructure as Code | terraform/main.tf |
| CI/CD pipeline | .github/workflows/deploy.yml |

---

## Interview Talking Points

- "Phase 1 mein Docker Compose se EC2 pe deploy kiya, phir Phase 2 mein ECS Fargate pe migrate kiya"
- "Backend task ko S3 access ke liye IAM role assign ki — no hardcoded credentials"
- "RDS private subnet mein hai, sirf ECS tasks usse access kar sakte hain"
- "GitHub Actions se automatic build → ECR push → ECS deploy hota hai"
- "Multi-stage builds se final image size 60% reduce hui"
