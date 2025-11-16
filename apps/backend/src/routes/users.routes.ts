import { Hono } from 'hono';
import { z } from 'zod';
import prisma from '../database/prisma';
import { authMiddleware, roleGuard } from '../middleware/auth';
import { UserRole } from '@prisma/client';
import { hashPassword } from '../utils/password';

const users = new Hono();

// All routes require authentication
users.use('/*', authMiddleware);

// Validation schemas
const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.enum(['ADMIN', 'MANAGER', 'EMPLOYEE']),
  departmentId: z.string().optional(),
  managerId: z.string().optional(),
});

const updateUserSchema = createUserSchema.partial();

// GET /users - List all users (Admin/Manager only)
users.get('/', roleGuard(UserRole.ADMIN, UserRole.MANAGER), async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '10');
    const search = c.req.query('search') || '';
    const role = c.req.query('role') as UserRole | undefined;
    const departmentId = c.req.query('departmentId');

    const skip = (page - 1) * limit;

    const where: any = {
      OR: search
        ? [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ]
        : undefined,
      role: role || undefined,
      departmentId: departmentId || undefined,
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        include: {
          department: true,
          manager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    const usersWithoutPassword = users.map(({ password, ...user }) => user);

    return c.json({
      data: usersWithoutPassword,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get users error:', error);
    return c.json({ error: 'Failed to get users' }, 500);
  }
});

// GET /users/:id - Get user by ID
users.get('/:id', async (c) => {
  try {
    const id = c.req.param('id');

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        department: true,
        manager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        employees: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    const { password, ...userWithoutPassword } = user;

    return c.json({ data: userWithoutPassword });
  } catch (error) {
    console.error('Get user error:', error);
    return c.json({ error: 'Failed to get user' }, 500);
  }
});

// POST /users - Create new user (Admin only)
users.post('/', roleGuard(UserRole.ADMIN), async (c) => {
  try {
    const body = await c.req.json();
    const data = createUserSchema.parse(body);

    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      return c.json({ error: 'Email already exists' }, 400);
    }

    const hashedPassword = await hashPassword(data.password);

    const user = await prisma.user.create({
      data: {
        ...data,
        password: hashedPassword,
      },
      include: {
        department: true,
      },
    });

    const { password, ...userWithoutPassword } = user;

    // Audit log
    const currentUser = c.get('user');
    await prisma.auditLog.create({
      data: {
        userId: currentUser.userId,
        action: 'CREATE',
        entity: 'User',
        entityId: user.id,
        changes: { created: userWithoutPassword },
      },
    });

    return c.json({ data: userWithoutPassword }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    console.error('Create user error:', error);
    return c.json({ error: 'Failed to create user' }, 500);
  }
});

// PUT /users/:id - Update user (Admin only)
users.put('/:id', roleGuard(UserRole.ADMIN), async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const data = updateUserSchema.parse(body);

    const existingUser = await prisma.user.findUnique({ where: { id } });

    if (!existingUser) {
      return c.json({ error: 'User not found' }, 404);
    }

    const updateData: any = { ...data };
    if (data.password) {
      updateData.password = await hashPassword(data.password);
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      include: {
        department: true,
      },
    });

    const { password, ...userWithoutPassword } = user;

    // Audit log
    const currentUser = c.get('user');
    await prisma.auditLog.create({
      data: {
        userId: currentUser.userId,
        action: 'UPDATE',
        entity: 'User',
        entityId: user.id,
        changes: { before: existingUser, after: userWithoutPassword },
      },
    });

    return c.json({ data: userWithoutPassword });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    console.error('Update user error:', error);
    return c.json({ error: 'Failed to update user' }, 500);
  }
});

// DELETE /users/:id - Delete user (Admin only)
users.delete('/:id', roleGuard(UserRole.ADMIN), async (c) => {
  try {
    const id = c.req.param('id');

    const user = await prisma.user.findUnique({ where: { id } });

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    await prisma.user.delete({ where: { id } });

    // Audit log
    const currentUser = c.get('user');
    await prisma.auditLog.create({
      data: {
        userId: currentUser.userId,
        action: 'DELETE',
        entity: 'User',
        entityId: id,
        changes: { deleted: user },
      },
    });

    return c.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    return c.json({ error: 'Failed to delete user' }, 500);
  }
});

export default users;
