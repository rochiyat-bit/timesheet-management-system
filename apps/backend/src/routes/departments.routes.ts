import { Hono } from 'hono';
import { z } from 'zod';
import prisma from '../database/prisma';
import { authMiddleware, roleGuard } from '../middleware/auth';
import { UserRole } from '@prisma/client';

const departments = new Hono();

departments.use('/*', authMiddleware);

// Validation schemas
const createDepartmentSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  isActive: z.boolean().default(true),
});

const updateDepartmentSchema = createDepartmentSchema.partial();

// GET /departments - List all departments
departments.get('/', async (c) => {
  try {
    const isActive = c.req.query('isActive');

    const where: any = {};
    if (isActive !== undefined) {
      where.isActive = isActive === 'true';
    }

    const departments = await prisma.department.findMany({
      where,
      include: {
        _count: {
          select: {
            users: true,
            projects: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return c.json({ data: departments });
  } catch (error) {
    console.error('Get departments error:', error);
    return c.json({ error: 'Failed to get departments' }, 500);
  }
});

// GET /departments/:id - Get department by ID
departments.get('/:id', async (c) => {
  try {
    const id = c.req.param('id');

    const department = await prisma.department.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
        projects: true,
      },
    });

    if (!department) {
      return c.json({ error: 'Department not found' }, 404);
    }

    return c.json({ data: department });
  } catch (error) {
    console.error('Get department error:', error);
    return c.json({ error: 'Failed to get department' }, 500);
  }
});

// POST /departments - Create new department (Admin only)
departments.post('/', roleGuard(UserRole.ADMIN), async (c) => {
  try {
    const body = await c.req.json();
    const data = createDepartmentSchema.parse(body);

    const existingDepartment = await prisma.department.findUnique({
      where: { name: data.name },
    });

    if (existingDepartment) {
      return c.json({ error: 'Department name already exists' }, 400);
    }

    const department = await prisma.department.create({
      data,
    });

    // Audit log
    const currentUser = c.get('user');
    await prisma.auditLog.create({
      data: {
        userId: currentUser.userId,
        action: 'CREATE',
        entity: 'Department',
        entityId: department.id,
        changes: { created: department },
      },
    });

    return c.json({ data: department }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    console.error('Create department error:', error);
    return c.json({ error: 'Failed to create department' }, 500);
  }
});

// PUT /departments/:id - Update department (Admin only)
departments.put('/:id', roleGuard(UserRole.ADMIN), async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const data = updateDepartmentSchema.parse(body);

    const existingDepartment = await prisma.department.findUnique({
      where: { id },
    });

    if (!existingDepartment) {
      return c.json({ error: 'Department not found' }, 404);
    }

    const department = await prisma.department.update({
      where: { id },
      data,
    });

    // Audit log
    const currentUser = c.get('user');
    await prisma.auditLog.create({
      data: {
        userId: currentUser.userId,
        action: 'UPDATE',
        entity: 'Department',
        entityId: department.id,
        changes: { before: existingDepartment, after: department },
      },
    });

    return c.json({ data: department });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    console.error('Update department error:', error);
    return c.json({ error: 'Failed to update department' }, 500);
  }
});

// DELETE /departments/:id - Delete department (Admin only)
departments.delete('/:id', roleGuard(UserRole.ADMIN), async (c) => {
  try {
    const id = c.req.param('id');

    const department = await prisma.department.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            projects: true,
          },
        },
      },
    });

    if (!department) {
      return c.json({ error: 'Department not found' }, 404);
    }

    if (department._count.users > 0 || department._count.projects > 0) {
      return c.json(
        {
          error: 'Cannot delete department with users or projects. Remove them first.',
        },
        400
      );
    }

    await prisma.department.delete({ where: { id } });

    // Audit log
    const currentUser = c.get('user');
    await prisma.auditLog.create({
      data: {
        userId: currentUser.userId,
        action: 'DELETE',
        entity: 'Department',
        entityId: id,
        changes: { deleted: department },
      },
    });

    return c.json({ message: 'Department deleted successfully' });
  } catch (error) {
    console.error('Delete department error:', error);
    return c.json({ error: 'Failed to delete department' }, 500);
  }
});

export default departments;
