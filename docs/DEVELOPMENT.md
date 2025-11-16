# Development Guide

## Getting Started

### Prerequisites
- Node.js 20+
- Bun 1.0+
- PostgreSQL 14+
- Git
- VS Code (recommended)

### Initial Setup

1. **Clone the repository**
```bash
git clone <repository-url>
cd timesheet-management-system
```

2. **Install dependencies**
```bash
# Root dependencies
npm install

# Backend
cd apps/backend
bun install

# Frontend
cd ../frontend
npm install
```

3. **Set up environment**
```bash
cp .env.example .env
# Edit .env with your local configuration
```

4. **Set up database**
```bash
cd apps/backend
bunx prisma migrate dev
bunx prisma generate
bun run db:seed
```

5. **Start development**
```bash
# From root directory
npm run dev

# Or individually:
# Backend
cd apps/backend && bun run dev

# Frontend
cd apps/frontend && npm run dev
```

## Project Structure

```
timesheet-management-system/
├── apps/
│   ├── backend/                 # Bun backend
│   │   ├── prisma/
│   │   │   ├── migrations/     # Database migrations
│   │   │   └── schema.prisma   # Database schema
│   │   ├── src/
│   │   │   ├── config/         # Configuration
│   │   │   │   └── env.ts      # Environment validation
│   │   │   ├── database/       # Database utilities
│   │   │   │   ├── prisma.ts   # Prisma client
│   │   │   │   └── seed.ts     # Database seeding
│   │   │   ├── middleware/     # Middleware
│   │   │   │   ├── auth.ts     # Authentication
│   │   │   │   ├── logger.ts   # Logging
│   │   │   │   └── error.ts    # Error handling
│   │   │   ├── routes/         # API routes
│   │   │   │   ├── auth.routes.ts
│   │   │   │   ├── users.routes.ts
│   │   │   │   ├── departments.routes.ts
│   │   │   │   ├── projects.routes.ts
│   │   │   │   ├── timesheets.routes.ts
│   │   │   │   └── reports.routes.ts
│   │   │   ├── utils/          # Utilities
│   │   │   │   ├── jwt.ts      # JWT utilities
│   │   │   │   └── password.ts # Password hashing
│   │   │   └── index.ts        # Entry point
│   │   └── package.json
│   └── frontend/               # Next.js frontend
│       ├── src/
│       │   ├── app/            # App router pages
│       │   │   ├── dashboard/
│       │   │   ├── timesheets/
│       │   │   ├── projects/
│       │   │   └── login/
│       │   ├── components/     # React components
│       │   │   └── Navbar.tsx
│       │   └── lib/            # Utilities
│       │       ├── api.ts      # API client
│       │       ├── store.ts    # State management
│       │       └── types.ts    # TypeScript types
│       └── package.json
├── docs/                       # Documentation
├── docker-compose.yml          # Docker configuration
└── package.json               # Root package.json
```

## Backend Development

### Adding a New API Route

1. **Create route file** in `apps/backend/src/routes/`:
```typescript
import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';
import prisma from '../database/prisma';

const myRoute = new Hono();

myRoute.use('/*', authMiddleware);

myRoute.get('/', async (c) => {
  // Your logic here
  return c.json({ data: [] });
});

export default myRoute;
```

2. **Register route** in `apps/backend/src/index.ts`:
```typescript
import myRoute from './routes/my.routes';

// In api routes section
api.route('/my-route', myRoute);
```

### Database Migrations

#### Create a migration
```bash
cd apps/backend
bunx prisma migrate dev --name add_new_field
```

#### Apply migrations
```bash
bunx prisma migrate deploy
```

#### Reset database
```bash
bunx prisma migrate reset
```

### Testing Backend

```bash
cd apps/backend
bun test
```

### Prisma Studio
```bash
cd apps/backend
bunx prisma studio
```

## Frontend Development

### Adding a New Page

1. **Create page** in `apps/frontend/src/app/`:
```typescript
// apps/frontend/src/app/my-page/page.tsx
'use client';

export default function MyPage() {
  return (
    <div>
      <h1>My Page</h1>
    </div>
  );
}
```

2. **Add layout** (optional):
```typescript
// apps/frontend/src/app/my-page/layout.tsx
export default function MyPageLayout({ children }) {
  return <div>{children}</div>;
}
```

### Creating Components

```typescript
// apps/frontend/src/components/MyComponent.tsx
'use client';

export default function MyComponent() {
  return <div>Component</div>;
}
```

### State Management

Using Zustand:
```typescript
// apps/frontend/src/lib/store.ts
import { create } from 'zustand';

interface MyState {
  count: number;
  increment: () => void;
}

export const useMyStore = create<MyState>((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));
```

### API Calls

```typescript
import api from '@/lib/api';

// GET request
const response = await api.get('/endpoint');

// POST request
const response = await api.post('/endpoint', { data });

// PUT request
const response = await api.put('/endpoint/:id', { data });

// DELETE request
const response = await api.delete('/endpoint/:id');
```

## Code Style

### TypeScript

- Use strict mode
- Avoid `any` type
- Define interfaces for data structures
- Use meaningful variable names

### Naming Conventions

- **Files**: kebab-case (my-component.tsx)
- **Components**: PascalCase (MyComponent)
- **Functions**: camelCase (myFunction)
- **Constants**: UPPER_SNAKE_CASE (MY_CONSTANT)
- **Types/Interfaces**: PascalCase (MyInterface)

### Code Formatting

We use Prettier (configured in project):
```bash
# Format code
npm run format

# Check formatting
npm run format:check
```

## Git Workflow

### Branch Naming
- Feature: `feature/description`
- Bug fix: `fix/description`
- Hotfix: `hotfix/description`

### Commit Messages
```
type(scope): description

[optional body]

[optional footer]
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

Example:
```
feat(timesheets): add export to Excel functionality

- Added Excel export button
- Implemented export service
- Added unit tests

Closes #123
```

### Pull Request Process

1. Create feature branch
2. Make changes
3. Write tests
4. Update documentation
5. Create PR
6. Code review
7. Merge

## Debugging

### Backend Debugging

Using VS Code:
```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Backend",
      "type": "node",
      "request": "launch",
      "cwd": "${workspaceFolder}/apps/backend",
      "runtimeExecutable": "bun",
      "runtimeArgs": ["--inspect-wait", "run", "src/index.ts"],
      "port": 9229
    }
  ]
}
```

### Frontend Debugging

1. **Chrome DevTools**: Use browser dev tools
2. **VS Code**: Install "Debugger for Chrome"
3. **React DevTools**: Install browser extension

## Performance

### Backend Optimization
- Use database indexes
- Implement caching
- Optimize queries
- Use pagination
- Connection pooling

### Frontend Optimization
- Code splitting
- Lazy loading
- Image optimization
- Minimize bundle size
- Use React.memo for expensive components

## Common Tasks

### Add a New User Role

1. Update enum in `prisma/schema.prisma`:
```prisma
enum UserRole {
  ADMIN
  MANAGER
  EMPLOYEE
  NEW_ROLE  // Add here
}
```

2. Run migration:
```bash
bunx prisma migrate dev --name add_new_role
```

3. Update TypeScript types
4. Update authorization logic

### Add a New Timesheet Status

Similar to adding user role:
1. Update Prisma schema
2. Run migration
3. Update frontend types
4. Update UI components

### Add Email Notifications

1. Install nodemailer: `bun add nodemailer`
2. Create email service
3. Configure SMTP settings
4. Call email service in workflows

## Environment Variables

### Backend
```env
DATABASE_URL=postgresql://...
BACKEND_PORT=3001
JWT_SECRET=secret
CORS_ORIGIN=http://localhost:3000
```

### Frontend
```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

## Troubleshooting

### Port Already in Use
```bash
# Find process using port
lsof -i :3000
lsof -i :3001

# Kill process
kill -9 <PID>
```

### Database Connection Error
- Check PostgreSQL is running
- Verify DATABASE_URL
- Check network connectivity

### Frontend Not Loading
- Clear Next.js cache: `rm -rf .next`
- Reinstall dependencies
- Check console for errors

## Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [Bun Documentation](https://bun.sh/docs)
- [Hono Documentation](https://hono.dev/)
- [Prisma Documentation](https://www.prisma.io/docs)
- [Tailwind CSS](https://tailwindcss.com/docs)
