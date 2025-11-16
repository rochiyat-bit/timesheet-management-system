import { Hono } from 'hono';
import { z } from 'zod';
import prisma from '../database/prisma';
import { authMiddleware, roleGuard } from '../middleware/auth';
import { UserRole, TimesheetStatus } from '@prisma/client';

const timesheets = new Hono();

timesheets.use('/*', authMiddleware);

// Validation schemas
const createTimesheetSchema = z.object({
  periodStart: z.string().datetime(),
  periodEnd: z.string().datetime(),
  notes: z.string().optional(),
});

const timesheetEntrySchema = z.object({
  projectId: z.string(),
  date: z.string().datetime(),
  hours: z.number().min(0).max(24),
  description: z.string().optional(),
  taskType: z.string().optional(),
});

const updateTimesheetSchema = z.object({
  notes: z.string().optional(),
  entries: z.array(timesheetEntrySchema).optional(),
});

const approvalSchema = z.object({
  action: z.enum(['APPROVED', 'REJECTED', 'REVISION_REQUESTED']),
  comments: z.string().optional(),
});

// GET /timesheets - List timesheets
timesheets.get('/', async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '10');
    const status = c.req.query('status') as TimesheetStatus | undefined;
    const userId = c.req.query('userId');

    const currentUser = c.get('user');
    const skip = (page - 1) * limit;

    // Employees can only see their own timesheets
    // Managers can see their team's timesheets
    // Admins can see all timesheets
    const where: any = {
      status: status || undefined,
    };

    if (currentUser.role === 'EMPLOYEE') {
      where.userId = currentUser.userId;
    } else if (currentUser.role === 'MANAGER' && !userId) {
      // Get manager's team members
      const manager = await prisma.user.findUnique({
        where: { id: currentUser.userId },
        include: { employees: true },
      });
      where.userId = {
        in: manager?.employees.map((e) => e.id) || [],
      };
    } else if (userId) {
      where.userId = userId;
    }

    const [timesheets, total] = await Promise.all([
      prisma.timesheet.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          entries: {
            include: {
              project: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
            },
          },
          _count: {
            select: {
              entries: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.timesheet.count({ where }),
    ]);

    return c.json({
      data: timesheets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get timesheets error:', error);
    return c.json({ error: 'Failed to get timesheets' }, 500);
  }
});

// GET /timesheets/:id - Get timesheet by ID
timesheets.get('/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const currentUser = c.get('user');

    const timesheet = await prisma.timesheet.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            department: true,
          },
        },
        entries: {
          include: {
            project: true,
          },
          orderBy: { date: 'asc' },
        },
        approvalHistory: {
          include: {
            approver: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!timesheet) {
      return c.json({ error: 'Timesheet not found' }, 404);
    }

    // Check permissions
    if (
      currentUser.role === 'EMPLOYEE' &&
      timesheet.userId !== currentUser.userId
    ) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    return c.json({ data: timesheet });
  } catch (error) {
    console.error('Get timesheet error:', error);
    return c.json({ error: 'Failed to get timesheet' }, 500);
  }
});

// POST /timesheets - Create new timesheet
timesheets.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const data = createTimesheetSchema.parse(body);
    const currentUser = c.get('user');

    const timesheet = await prisma.timesheet.create({
      data: {
        userId: currentUser.userId,
        periodStart: new Date(data.periodStart),
        periodEnd: new Date(data.periodEnd),
        notes: data.notes,
        status: TimesheetStatus.DRAFT,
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

    return c.json({ data: timesheet }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    console.error('Create timesheet error:', error);
    return c.json({ error: 'Failed to create timesheet' }, 500);
  }
});

// PUT /timesheets/:id - Update timesheet
timesheets.put('/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const data = updateTimesheetSchema.parse(body);
    const currentUser = c.get('user');

    const existingTimesheet = await prisma.timesheet.findUnique({
      where: { id },
      include: { entries: true },
    });

    if (!existingTimesheet) {
      return c.json({ error: 'Timesheet not found' }, 404);
    }

    // Only owner can update their timesheet
    if (existingTimesheet.userId !== currentUser.userId) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    // Can't update approved/rejected timesheets
    if (
      existingTimesheet.status === TimesheetStatus.APPROVED ||
      existingTimesheet.status === TimesheetStatus.REJECTED
    ) {
      return c.json(
        { error: 'Cannot update approved or rejected timesheet' },
        400
      );
    }

    // Update entries if provided
    if (data.entries) {
      // Delete existing entries
      await prisma.timesheetEntry.deleteMany({
        where: { timesheetId: id },
      });

      // Create new entries
      await prisma.timesheetEntry.createMany({
        data: data.entries.map((entry) => ({
          timesheetId: id,
          projectId: entry.projectId,
          date: new Date(entry.date),
          hours: entry.hours,
          description: entry.description,
          taskType: entry.taskType,
        })),
      });
    }

    // Calculate total hours
    const entries = await prisma.timesheetEntry.findMany({
      where: { timesheetId: id },
    });

    const totalHours = entries.reduce((sum, entry) => sum + entry.hours, 0);

    const timesheet = await prisma.timesheet.update({
      where: { id },
      data: {
        notes: data.notes,
        totalHours,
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
        entries: {
          include: {
            project: true,
          },
        },
      },
    });

    return c.json({ data: timesheet });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    console.error('Update timesheet error:', error);
    return c.json({ error: 'Failed to update timesheet' }, 500);
  }
});

// POST /timesheets/:id/submit - Submit timesheet for approval
timesheets.post('/:id/submit', async (c) => {
  try {
    const id = c.req.param('id');
    const currentUser = c.get('user');

    const timesheet = await prisma.timesheet.findUnique({
      where: { id },
      include: { entries: true },
    });

    if (!timesheet) {
      return c.json({ error: 'Timesheet not found' }, 404);
    }

    if (timesheet.userId !== currentUser.userId) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    if (timesheet.status !== TimesheetStatus.DRAFT) {
      return c.json({ error: 'Timesheet already submitted' }, 400);
    }

    if (timesheet.entries.length === 0) {
      return c.json({ error: 'Cannot submit empty timesheet' }, 400);
    }

    const updatedTimesheet = await prisma.timesheet.update({
      where: { id },
      data: {
        status: TimesheetStatus.SUBMITTED,
        submittedAt: new Date(),
      },
      include: {
        user: true,
        entries: {
          include: { project: true },
        },
      },
    });

    // Create approval history
    await prisma.approvalHistory.create({
      data: {
        timesheetId: id,
        approverId: currentUser.userId,
        action: TimesheetStatus.SUBMITTED,
        comments: 'Timesheet submitted for approval',
      },
    });

    return c.json({ data: updatedTimesheet });
  } catch (error) {
    console.error('Submit timesheet error:', error);
    return c.json({ error: 'Failed to submit timesheet' }, 500);
  }
});

// POST /timesheets/:id/approve - Approve/Reject timesheet
timesheets.post(
  '/:id/approve',
  roleGuard(UserRole.ADMIN, UserRole.MANAGER),
  async (c) => {
    try {
      const id = c.req.param('id');
      const body = await c.req.json();
      const data = approvalSchema.parse(body);
      const currentUser = c.get('user');

      const timesheet = await prisma.timesheet.findUnique({
        where: { id },
        include: { user: true },
      });

      if (!timesheet) {
        return c.json({ error: 'Timesheet not found' }, 404);
      }

      if (timesheet.status !== TimesheetStatus.SUBMITTED) {
        return c.json({ error: 'Timesheet not submitted for approval' }, 400);
      }

      // Managers can only approve their team members' timesheets
      if (currentUser.role === 'MANAGER') {
        const manager = await prisma.user.findUnique({
          where: { id: currentUser.userId },
          include: { employees: true },
        });

        const canApprove = manager?.employees.some(
          (emp) => emp.id === timesheet.userId
        );

        if (!canApprove) {
          return c.json({ error: 'Forbidden - Not your team member' }, 403);
        }
      }

      const updateData: any = {
        status: data.action as TimesheetStatus,
      };

      if (data.action === 'APPROVED') {
        updateData.approvedAt = new Date();
      } else if (data.action === 'REJECTED') {
        updateData.rejectedAt = new Date();
        updateData.rejectionNote = data.comments;
      }

      const updatedTimesheet = await prisma.timesheet.update({
        where: { id },
        data: updateData,
        include: {
          user: true,
          entries: {
            include: { project: true },
          },
        },
      });

      // Create approval history
      await prisma.approvalHistory.create({
        data: {
          timesheetId: id,
          approverId: currentUser.userId,
          action: data.action as TimesheetStatus,
          comments: data.comments,
        },
      });

      return c.json({ data: updatedTimesheet });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return c.json({ error: 'Validation error', details: error.errors }, 400);
      }
      console.error('Approve timesheet error:', error);
      return c.json({ error: 'Failed to approve timesheet' }, 500);
    }
  }
);

// DELETE /timesheets/:id - Delete timesheet
timesheets.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const currentUser = c.get('user');

    const timesheet = await prisma.timesheet.findUnique({
      where: { id },
    });

    if (!timesheet) {
      return c.json({ error: 'Timesheet not found' }, 404);
    }

    if (
      timesheet.userId !== currentUser.userId &&
      currentUser.role !== 'ADMIN'
    ) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    // Can only delete draft timesheets
    if (timesheet.status !== TimesheetStatus.DRAFT) {
      return c.json({ error: 'Can only delete draft timesheets' }, 400);
    }

    await prisma.timesheet.delete({ where: { id } });

    return c.json({ message: 'Timesheet deleted successfully' });
  } catch (error) {
    console.error('Delete timesheet error:', error);
    return c.json({ error: 'Failed to delete timesheet' }, 500);
  }
});

export default timesheets;
