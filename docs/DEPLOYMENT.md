# Deployment Guide

## Prerequisites

- Server with Docker and Docker Compose installed
- Domain name (optional, for production)
- SSL certificate (recommended for production)
- PostgreSQL backup strategy
- Email service (for notifications, optional)

## Production Deployment

### 1. Server Setup

#### Install Docker
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo apt install docker-compose-plugin -y

# Add user to docker group
sudo usermod -aG docker $USER
newgrp docker
```

### 2. Application Setup

#### Clone Repository
```bash
git clone <your-repository-url>
cd timesheet-management-system
```

#### Configure Environment
```bash
# Copy environment template
cp .env.example .env

# Edit environment variables
nano .env
```

**Important Environment Variables**:
```env
# Database
DATABASE_URL=postgresql://timesheet_user:STRONG_PASSWORD@postgres:5432/timesheet_db

# Backend
JWT_SECRET=generate-a-strong-secret-min-32-characters
NODE_ENV=production
CORS_ORIGIN=https://your-domain.com

# Frontend
NEXT_PUBLIC_API_URL=https://your-domain.com/api
```

#### Generate Secure JWT Secret
```bash
openssl rand -base64 32
```

### 3. Build and Deploy

#### Start Services
```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Check service status
docker-compose ps
```

#### Run Database Migrations
```bash
# Run migrations
docker-compose exec backend bunx prisma migrate deploy

# Generate Prisma client
docker-compose exec backend bunx prisma generate

# Seed database (optional)
docker-compose exec backend bun run db:seed
```

### 4. Nginx Reverse Proxy (Recommended)

#### Install Nginx
```bash
sudo apt install nginx -y
```

#### Configure Nginx
Create `/etc/nginx/sites-available/timesheet`:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Frontend
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # API Docs
    location /docs {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
    }

    # Client max body size
    client_max_body_size 10M;
}
```

Enable site:
```bash
sudo ln -s /etc/nginx/sites-available/timesheet /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 5. SSL Certificate with Let's Encrypt

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Obtain certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal is configured automatically
# Test renewal
sudo certbot renew --dry-run
```

### 6. Backup Strategy

#### Database Backup Script
Create `/opt/backups/backup-db.sh`:
```bash
#!/bin/bash

# Configuration
BACKUP_DIR="/opt/backups/postgres"
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/timesheet_db_$DATE.sql.gz"
RETENTION_DAYS=7

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup database
docker-compose exec -T postgres pg_dump -U timesheet_user timesheet_db | gzip > $BACKUP_FILE

# Remove old backups
find $BACKUP_DIR -name "*.sql.gz" -mtime +$RETENTION_DAYS -delete

echo "Backup completed: $BACKUP_FILE"
```

Make executable and add to cron:
```bash
chmod +x /opt/backups/backup-db.sh

# Add to crontab (daily at 2 AM)
crontab -e
# Add: 0 2 * * * /opt/backups/backup-db.sh
```

#### Restore from Backup
```bash
gunzip < backup_file.sql.gz | docker-compose exec -T postgres psql -U timesheet_user -d timesheet_db
```

### 7. Monitoring

#### Health Checks
```bash
# Backend health
curl http://localhost:3001/health

# Check all services
docker-compose ps
```

#### View Logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend

# Last 100 lines
docker-compose logs --tail=100 backend
```

### 8. Updates and Maintenance

#### Update Application
```bash
# Pull latest changes
git pull origin main

# Rebuild and restart
docker-compose down
docker-compose build --no-cache
docker-compose up -d

# Run migrations
docker-compose exec backend bunx prisma migrate deploy
```

#### Database Migrations
```bash
# Check migration status
docker-compose exec backend bunx prisma migrate status

# Apply pending migrations
docker-compose exec backend bunx prisma migrate deploy
```

### 9. Performance Optimization

#### Enable Redis Caching
Update `docker-compose.yml` to include Redis and configure backend to use it.

#### Database Connection Pooling
Prisma handles connection pooling. Configure in `schema.prisma`:
```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  pool_timeout = 20
  connection_limit = 10
}
```

#### CDN for Static Assets
Configure frontend to serve static assets via CDN.

### 10. Security Checklist

- [ ] Change default passwords
- [ ] Generate strong JWT secret (min 32 chars)
- [ ] Enable HTTPS with valid SSL certificate
- [ ] Configure firewall (ufw/iptables)
- [ ] Enable rate limiting
- [ ] Set up fail2ban
- [ ] Regular security updates
- [ ] Database backups
- [ ] Monitor logs
- [ ] Use environment variables for secrets

### 11. Troubleshooting

#### Container won't start
```bash
# Check logs
docker-compose logs backend

# Restart service
docker-compose restart backend
```

#### Database connection issues
```bash
# Check if PostgreSQL is running
docker-compose ps postgres

# Check database logs
docker-compose logs postgres

# Verify DATABASE_URL
docker-compose exec backend env | grep DATABASE_URL
```

#### Frontend not connecting to backend
- Check CORS_ORIGIN in backend .env
- Verify NEXT_PUBLIC_API_URL in frontend
- Check Nginx proxy configuration

## Cloud Deployment

### AWS ECS
- Use ECR for Docker images
- Deploy with ECS Fargate
- Use RDS for PostgreSQL
- Use ElastiCache for Redis
- Configure ALB for load balancing

### DigitalOcean
- Use App Platform or Droplets
- Managed PostgreSQL database
- Managed Redis
- Spaces for file storage

### Kubernetes
- Create Kubernetes manifests
- Use Helm charts
- Configure ingress
- Set up persistent volumes
- Deploy to GKE, EKS, or AKS

## Environment-Specific Configuration

### Staging
```env
NODE_ENV=staging
NEXT_PUBLIC_API_URL=https://staging-api.your-domain.com/api
```

### Production
```env
NODE_ENV=production
NEXT_PUBLIC_API_URL=https://api.your-domain.com/api
```
