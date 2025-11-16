import { Hono } from 'hono';
import { z } from 'zod';
import prisma from '../database/prisma';
import { authMiddleware, roleGuard } from '../middleware/auth';
import { UserRole, ProjectStatus } from '@prisma/client';

const projects = new Hono();

projects.use('/*', authMiddleware);

// Validation schemas
const createProjectSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  status: z.nativeEnum(ProjectStatus).default(ProjectStatus.ACTIVE),
  departmentId: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

const updateProjectSchema = createProjectSchema.partial();

const addMemberSchema = z.object({
  userId: z.string(),
  role: z.string().optional(),
  hourlyRate: z.number().optional(),
});

// GET /projects - List all projects
projects.get('/', async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '10');
    const search = c.req.query('search') || '';
    const status = c.req.query('status') as ProjectStatus | undefined;
    const departmentId = c.req.query('departmentId');

    const skip = (page - 1) * limit;

    const where: any = {
      OR: search
        ? [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
          ]
        : undefined,
      status: status || undefined,
      departmentId: departmentId || undefined,
    };

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        skip,
        take: limit,
        include: {
          department: true,
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
            },
          },
          _count: {
            select: {
              timesheetEntries: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.project.count({ where }),
    ]);

    return c.json({
      data: projects,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get projects error:', error);
    return c.json({ error: 'Failed to get projects' }, 500);
  }
});

// GET /projects/:id - Get project by ID
projects.get('/:id', async (c) => {
  try {
    const id = c.req.param('id');

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        department: true,
        members: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true,
              },
            },
          },
        },
      },
    });

    if (!project) {
      return c.json({ error: 'Project not found' }, 404);
    }

    return c.json({ data: project });
  } catch (error) {
    console.error('Get project error:', error);
    return c.json({ error: 'Failed to get project' }, 500);
  }
});

// POST /projects - Create new project (Admin/Manager only)
projects.post('/', roleGuard(UserRole.ADMIN, UserRole.MANAGER), async (c) => {
  try {
    const body = await c.req.json();
    const data = createProjectSchema.parse(body);

    const existingProject = await prisma.project.findUnique({
      where: { code: data.code },
    });

    if (existingProject) {
      return c.json({ error: 'Project code already exists' }, 400);
    }

    const project = await prisma.project.create({
      data: {
        ...data,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
      },
      include: {
        department: true,
      },
    });

    // Audit log
    const currentUser = c.get('user');
    await prisma.auditLog.create({
      data: {
        userId: currentUser.userId,
        action: 'CREATE',
        entity: 'Project',
        entityId: project.id,
        changes: { created: project },
      },
    });

    return c.json({ data: project }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    console.error('Create project error:', error);
    return c.json({ error: 'Failed to create project' }, 500);
  }
});

// PUT /projects/:id - Update project
projects.put('/:id', roleGuard(UserRole.ADMIN, UserRole.MANAGER), async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const data = updateProjectSchema.parse(body);

    const existingProject = await prisma.project.findUnique({ where: { id } });

    if (!existingProject) {
      return c.json({ error: 'Project not found' }, 404);
    }

    const project = await prisma.project.update({
      where: { id },
      data: {
        ...data,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
      },
      include: {
        department: true,
      },
    });

    // Audit log
    const currentUser = c.get('user');
    await prisma.auditLog.create({
      data: {
        userId: currentUser.userId,
        action: 'UPDATE',
        entity: 'Project',
        entityId: project.id,
        changes: { before: existingProject, after: project },
      },
    });

    return c.json({ data: project });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    console.error('Update project error:', error);
    return c.json({ error: 'Failed to update project' }, 500);
  }
});

// DELETE /projects/:id - Delete project
projects.delete('/:id', roleGuard(UserRole.ADMIN), async (c) => {
  try {
    const id = c.req.param('id');

    const project = await prisma.project.findUnique({ where: { id } });

    if (!project) {
      return c.json({ error: 'Project not found' }, 404);
    }

    await prisma.project.delete({ where: { id } });

    // Audit log
    const currentUser = c.get('user');
    await prisma.auditLog.create({
      data: {
        userId: currentUser.userId,
        action: 'DELETE',
        entity: 'Project',
        entityId: id,
        changes: { deleted: project },
      },
    });

    return c.json({ message: 'Project deleted successfully' });
  } catch (error) {
    console.error('Delete project error:', error);
    return c.json({ error: 'Failed to delete project' }, 500);
  }
});

// POST /projects/:id/members - Add member to project
projects.post('/:id/members', roleGuard(UserRole.ADMIN, UserRole.MANAGER), async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const data = addMemberSchema.parse(body);

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      return c.json({ error: 'Project not found' }, 404);
    }

    const user = await prisma.user.findUnique({ where: { id: data.userId } });
    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    const existingMember = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId: id,
          userId: data.userId,
        },
      },
    });

    if (existingMember) {
      return c.json({ error: 'User is already a member of this project' }, 400);
    }

    const member = await prisma.projectMember.create({
      data: {
        projectId: id,
        userId: data.userId,
        role: data.role,
        hourlyRate: data.hourlyRate,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    return c.json({ data: member }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    console.error('Add member error:', error);
    return c.json({ error: 'Failed to add member' }, 500);
  }
});

// DELETE /projects/:id/members/:userId - Remove member from project
projects.delete('/:id/members/:userId', roleGuard(UserRole.ADMIN, UserRole.MANAGER), async (c) => {
  try {
    const id = c.req.param('id');
    const userId = c.req.param('userId');

    await prisma.projectMember.delete({
      where: {
        projectId_userId: {
          projectId: id,
          userId: userId,
        },
      },
    });

    return c.json({ message: 'Member removed successfully' });
  } catch (error) {
    console.error('Remove member error:', error);
    return c.json({ error: 'Failed to remove member' }, 500);
  }
});

export default projects;
