import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { swaggerUI } from '@hono/swagger-ui';
import { env } from './config/env';
import { loggerMiddleware } from './middleware/logger';
import { errorHandler } from './middleware/error';

// Routes
import authRoutes from './routes/auth.routes';
import usersRoutes from './routes/users.routes';
import departmentsRoutes from './routes/departments.routes';
import projectsRoutes from './routes/projects.routes';
import timesheetsRoutes from './routes/timesheets.routes';
import reportsRoutes from './routes/reports.routes';

const app = new Hono();

// Global middleware
app.use(
  '*',
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  })
);

app.use('*', loggerMiddleware);

// Health check
app.get('/', (c) => {
  return c.json({
    name: 'Timesheet Management System API',
    version: '1.0.0',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
const api = new Hono();

api.route('/auth', authRoutes);
api.route('/users', usersRoutes);
api.route('/departments', departmentsRoutes);
api.route('/projects', projectsRoutes);
api.route('/timesheets', timesheetsRoutes);
api.route('/reports', reportsRoutes);

app.route('/api', api);

// Swagger UI
app.get(
  '/docs',
  swaggerUI({
    url: '/api/openapi.json',
  })
);

// OpenAPI spec
app.get('/api/openapi.json', (c) => {
  return c.json({
    openapi: '3.0.0',
    info: {
      title: 'Timesheet Management System API',
      version: '1.0.0',
      description: 'Enterprise-grade Timesheet Management System API with authentication, authorization, and comprehensive reporting',
      contact: {
        name: 'API Support',
        email: 'support@yourcompany.com',
      },
    },
    servers: [
      {
        url: `http://localhost:${env.BACKEND_PORT}/api`,
        description: 'Development server',
      },
      {
        url: 'https://api.production.com/api',
        description: 'Production server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            email: { type: 'string', format: 'email' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            role: { type: 'string', enum: ['ADMIN', 'MANAGER', 'EMPLOYEE'] },
            departmentId: { type: 'string', nullable: true },
            managerId: { type: 'string', nullable: true },
            isActive: { type: 'boolean' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Department: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string', nullable: true },
            isActive: { type: 'boolean' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Project: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            code: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'COMPLETED', 'ARCHIVED'] },
            departmentId: { type: 'string', nullable: true },
            startDate: { type: 'string', format: 'date-time', nullable: true },
            endDate: { type: 'string', format: 'date-time', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Timesheet: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            periodStart: { type: 'string', format: 'date-time' },
            periodEnd: { type: 'string', format: 'date-time' },
            status: {
              type: 'string',
              enum: ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'REVISION_REQUESTED'],
            },
            totalHours: { type: 'number' },
            notes: { type: 'string', nullable: true },
            submittedAt: { type: 'string', format: 'date-time', nullable: true },
            approvedAt: { type: 'string', format: 'date-time', nullable: true },
            rejectedAt: { type: 'string', format: 'date-time', nullable: true },
            rejectionNote: { type: 'string', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        TimesheetEntry: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            timesheetId: { type: 'string' },
            projectId: { type: 'string' },
            date: { type: 'string', format: 'date-time' },
            hours: { type: 'number' },
            description: { type: 'string', nullable: true },
            taskType: { type: 'string', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            details: { type: 'array', items: { type: 'object' } },
          },
        },
      },
    },
    paths: {
      '/auth/login': {
        post: {
          summary: 'User login',
          tags: ['Authentication'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string', minLength: 6 },
                  },
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'Login successful',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      token: { type: 'string' },
                      user: { $ref: '#/components/schemas/User' },
                    },
                  },
                },
              },
            },
            '401': {
              description: 'Invalid credentials',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/Error' },
                },
              },
            },
          },
        },
      },
      '/auth/register': {
        post: {
          summary: 'User registration',
          tags: ['Authentication'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password', 'firstName', 'lastName'],
                  properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string', minLength: 6 },
                    firstName: { type: 'string' },
                    lastName: { type: 'string' },
                    departmentId: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '201': {
              description: 'Registration successful',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      token: { type: 'string' },
                      user: { $ref: '#/components/schemas/User' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/auth/me': {
        get: {
          summary: 'Get current user',
          tags: ['Authentication'],
          security: [{ bearerAuth: [] }],
          responses: {
            '200': {
              description: 'User details',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      user: { $ref: '#/components/schemas/User' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/users': {
        get: {
          summary: 'List all users',
          tags: ['Users'],
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
            { name: 'search', in: 'query', schema: { type: 'string' } },
            { name: 'role', in: 'query', schema: { type: 'string', enum: ['ADMIN', 'MANAGER', 'EMPLOYEE'] } },
            { name: 'departmentId', in: 'query', schema: { type: 'string' } },
          ],
          responses: {
            '200': {
              description: 'List of users',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'array', items: { $ref: '#/components/schemas/User' } },
                      pagination: {
                        type: 'object',
                        properties: {
                          page: { type: 'integer' },
                          limit: { type: 'integer' },
                          total: { type: 'integer' },
                          totalPages: { type: 'integer' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/timesheets': {
        get: {
          summary: 'List timesheets',
          tags: ['Timesheets'],
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED'] } },
            { name: 'userId', in: 'query', schema: { type: 'string' } },
          ],
          responses: {
            '200': {
              description: 'List of timesheets',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'array', items: { $ref: '#/components/schemas/Timesheet' } },
                      pagination: {
                        type: 'object',
                        properties: {
                          page: { type: 'integer' },
                          limit: { type: 'integer' },
                          total: { type: 'integer' },
                          totalPages: { type: 'integer' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/reports/dashboard': {
        get: {
          summary: 'Get dashboard statistics',
          tags: ['Reports'],
          security: [{ bearerAuth: [] }],
          responses: {
            '200': {
              description: 'Dashboard statistics',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'object' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    tags: [
      { name: 'Authentication', description: 'Authentication endpoints' },
      { name: 'Users', description: 'User management endpoints' },
      { name: 'Departments', description: 'Department management endpoints' },
      { name: 'Projects', description: 'Project management endpoints' },
      { name: 'Timesheets', description: 'Timesheet management endpoints' },
      { name: 'Reports', description: 'Reporting and analytics endpoints' },
    ],
  });
});

// Error handling
app.onError(errorHandler);

// Start server
const port = parseInt(env.BACKEND_PORT);

console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 Timesheet Management System API                     ║
║                                                           ║
║   Environment: ${env.NODE_ENV.padEnd(44)}║
║   Port: ${port.toString().padEnd(50)}║
║   API: http://localhost:${port}/api${' '.repeat(28)}║
║   Docs: http://localhost:${port}/docs${' '.repeat(27)}║
║   Health: http://localhost:${port}/health${' '.repeat(25)}║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
`);

export default {
  port,
  fetch: app.fetch,
};
