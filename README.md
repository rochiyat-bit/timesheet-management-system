# Timesheet Management System

Enterprise-grade Timesheet Management System built with Next.js and Bun for large-scale organizations.

## 🚀 Features

### Core Features
- **User Management**: Multi-role support (Admin, Manager, Employee)
- **Department Management**: Organize users by departments
- **Project Management**: Track projects with members and hourly rates
- **Timesheet Management**: Create, submit, and approve timesheets
- **Approval Workflow**: Multi-level approval system with revision requests
- **Reporting & Analytics**: Comprehensive dashboards and reports
- **Audit Logging**: Track all system activities
- **RESTful API**: Well-documented API with Swagger/OpenAPI

### Security Features
- JWT-based authentication
- Role-based access control (RBAC)
- Password hashing with bcrypt
- CORS protection
- Rate limiting ready
- Secure password policies

### Production-Ready Features
- Docker containerization
- PostgreSQL database with Prisma ORM
- Redis caching support
- Health check endpoints
- Error handling and logging
- TypeScript for type safety
- Responsive UI with Tailwind CSS

## 📋 Prerequisites

- **Node.js** 20+ (for frontend)
- **Bun** 1.0+ (for backend)
- **PostgreSQL** 14+
- **Redis** 7+ (optional, for caching)
- **Docker** & **Docker Compose** (for containerized deployment)

## 🛠️ Technology Stack

### Backend
- **Runtime**: Bun
- **Framework**: Hono
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Authentication**: JWT + bcryptjs
- **Validation**: Zod
- **API Documentation**: Swagger/OpenAPI

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **HTTP Client**: Axios
- **Form Handling**: React Hook Form
- **Date Handling**: date-fns
- **Icons**: Lucide React

## 📦 Installation

### Option 1: Docker (Recommended for Production)

1. Clone the repository:
```bash
git clone <repository-url>
cd timesheet-management-system
```

2. Create environment file:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Start services with Docker Compose:
```bash
docker-compose up -d
```

4. Run database migrations:
```bash
docker-compose exec backend bunx prisma migrate deploy
```

5. Seed the database (optional):
```bash
docker-compose exec backend bun run db:seed
```

6. Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001/api
- API Documentation: http://localhost:3001/docs

### Option 2: Local Development

1. Clone the repository:
```bash
git clone <repository-url>
cd timesheet-management-system
```

2. Install dependencies:
```bash
# Install root dependencies
npm install

# Install backend dependencies
cd apps/backend
bun install

# Install frontend dependencies
cd ../frontend
npm install
```

3. Set up environment variables:
```bash
# Copy example env file
cp .env.example .env

# Edit .env with your configuration
# Make sure to set:
# - DATABASE_URL (PostgreSQL connection string)
# - JWT_SECRET (min 32 characters)
# - CORS_ORIGIN (frontend URL)
```

4. Set up the database:
```bash
# From apps/backend directory
bunx prisma migrate dev
bunx prisma generate
bun run db:seed  # Optional: Seed with sample data
```

5. Start development servers:
```bash
# From root directory
npm run dev

# Or start individually:
# Backend (from apps/backend)
bun run dev

# Frontend (from apps/frontend)
npm run dev
```

6. Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001/api
- API Documentation: http://localhost:3001/docs
- Prisma Studio: `bunx prisma studio` (from apps/backend)

## 🔐 Default Credentials

After seeding the database, you can use these credentials:

| Role     | Email                    | Password    |
|----------|--------------------------|-------------|
| Admin    | admin@company.com        | password123 |
| Manager  | manager1@company.com     | password123 |
| Employee | employee1@company.com    | password123 |

**⚠️ Important**: Change these credentials in production!

## 📚 API Documentation

### Interactive API Documentation
Access the Swagger UI at: `http://localhost:3001/docs`

### API Endpoints

#### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/me` - Get current user

#### Users
- `GET /api/users` - List users (Admin/Manager)
- `GET /api/users/:id` - Get user details
- `POST /api/users` - Create user (Admin)
- `PUT /api/users/:id` - Update user (Admin)
- `DELETE /api/users/:id` - Delete user (Admin)

#### Departments
- `GET /api/departments` - List departments
- `GET /api/departments/:id` - Get department details
- `POST /api/departments` - Create department (Admin)
- `PUT /api/departments/:id` - Update department (Admin)
- `DELETE /api/departments/:id` - Delete department (Admin)

#### Projects
- `GET /api/projects` - List projects
- `GET /api/projects/:id` - Get project details
- `POST /api/projects` - Create project (Admin/Manager)
- `PUT /api/projects/:id` - Update project (Admin/Manager)
- `DELETE /api/projects/:id` - Delete project (Admin)
- `POST /api/projects/:id/members` - Add project member
- `DELETE /api/projects/:id/members/:userId` - Remove project member

#### Timesheets
- `GET /api/timesheets` - List timesheets
- `GET /api/timesheets/:id` - Get timesheet details
- `POST /api/timesheets` - Create timesheet
- `PUT /api/timesheets/:id` - Update timesheet
- `DELETE /api/timesheets/:id` - Delete timesheet (draft only)
- `POST /api/timesheets/:id/submit` - Submit for approval
- `POST /api/timesheets/:id/approve` - Approve/Reject (Manager/Admin)

#### Reports
- `GET /api/reports/dashboard` - Dashboard statistics
- `GET /api/reports/hours-by-project` - Hours by project
- `GET /api/reports/hours-by-user` - Hours by user
- `GET /api/reports/timesheet-status` - Timesheet status summary

## 🗄️ Database Schema

The system uses PostgreSQL with the following main entities:

- **Users**: Employee information with roles
- **Departments**: Organizational units
- **Projects**: Projects with members and rates
- **Timesheets**: Time tracking periods
- **TimesheetEntries**: Individual time entries
- **ApprovalHistory**: Approval workflow tracking
- **AuditLogs**: System activity tracking

See `apps/backend/prisma/schema.prisma` for full schema details.

## 🔧 Configuration

### Environment Variables

#### Backend (.env)
```env
DATABASE_URL=postgresql://user:password@localhost:5432/timesheet_db
BACKEND_PORT=3001
NODE_ENV=development
JWT_SECRET=your-super-secret-jwt-key-min-32-characters
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:3000
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX_REQUESTS=100
```

#### Frontend
```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

## 🚀 Deployment

### Production Deployment with Docker

1. Update environment variables for production
2. Build and deploy:
```bash
docker-compose -f docker-compose.yml up -d
```

### Database Migrations

```bash
# Generate migration
cd apps/backend
bunx prisma migrate dev --name migration_name

# Apply migration in production
bunx prisma migrate deploy
```

### Health Checks

- Backend: `GET /health`
- Database: Automatic via Docker health checks

## 🧪 Testing

```bash
# Backend tests
cd apps/backend
bun test

# Frontend tests
cd apps/frontend
npm test
```

## 📊 Project Structure

```
timesheet-management-system/
├── apps/
│   ├── backend/              # Bun backend application
│   │   ├── prisma/          # Database schema and migrations
│   │   ├── src/
│   │   │   ├── config/      # Configuration files
│   │   │   ├── database/    # Database utilities
│   │   │   ├── middleware/  # Express-like middleware
│   │   │   ├── routes/      # API routes
│   │   │   ├── utils/       # Utility functions
│   │   │   └── index.ts     # Entry point
│   │   └── package.json
│   └── frontend/            # Next.js frontend application
│       ├── src/
│       │   ├── app/         # Next.js app router pages
│       │   ├── components/  # React components
│       │   └── lib/         # Utilities and types
│       └── package.json
├── docker-compose.yml       # Docker orchestration
├── .env.example            # Environment variables template
└── README.md               # This file
```

## 🔒 Security Best Practices

1. **Change default JWT secret** in production
2. **Use strong passwords** (min 32 chars for JWT_SECRET)
3. **Enable HTTPS** in production
4. **Configure CORS** properly
5. **Implement rate limiting**
6. **Regular security updates**
7. **Database backups**
8. **Monitor audit logs**

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License.

## 📧 Support

For support, email support@yourcompany.com or open an issue in the repository.

## 🎯 Roadmap

- [ ] Email notifications
- [ ] Export to Excel/PDF
- [ ] Mobile app
- [ ] Advanced reporting
- [ ] Integration with payroll systems
- [ ] Multi-language support
- [ ] Dark mode
- [ ] Calendar view for timesheets

## 🙏 Acknowledgments

- Built with [Next.js](https://nextjs.org/)
- Powered by [Bun](https://bun.sh/)
- API framework: [Hono](https://hono.dev/)
- Database ORM: [Prisma](https://www.prisma.io/)
- UI styling: [Tailwind CSS](https://tailwindcss.com/)
