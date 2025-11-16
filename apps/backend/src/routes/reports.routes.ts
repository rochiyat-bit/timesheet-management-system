import { Hono } from 'hono';
import prisma from '../database/prisma';
import { authMiddleware, roleGuard } from '../middleware/auth';
import { UserRole, TimesheetStatus } from '@prisma/client';

const reports = new Hono();

reports.use('/*', authMiddleware);

// GET /reports/dashboard - Dashboard statistics
reports.get('/dashboard', async (c) => {
  try {
    const currentUser = c.get('user');

    // Get statistics based on user role
    let stats: any = {};

    if (currentUser.role === 'ADMIN') {
      // Admin sees all statistics
      const [
        totalUsers,
        totalProjects,
        totalDepartments,
        pendingTimesheets,
        approvedTimesheets,
        totalHoursThisMonth,
      ] = await Promise.all([
        prisma.user.count({ where: { isActive: true } }),
        prisma.project.count({ where: { status: 'ACTIVE' } }),
        prisma.department.count({ where: { isActive: true } }),
        prisma.timesheet.count({ where: { status: TimesheetStatus.SUBMITTED } }),
        prisma.timesheet.count({ where: { status: TimesheetStatus.APPROVED } }),
        prisma.timesheetEntry.aggregate({
          _sum: { hours: true },
          where: {
            date: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        }),
      ]);

      stats = {
        totalUsers,
        totalProjects,
        totalDepartments,
        pendingTimesheets,
        approvedTimesheets,
        totalHoursThisMonth: totalHoursThisMonth._sum.hours || 0,
      };
    } else if (currentUser.role === 'MANAGER') {
      // Manager sees their team's statistics
      const manager = await prisma.user.findUnique({
        where: { id: currentUser.userId },
        include: { employees: true },
      });

      const employeeIds = manager?.employees.map((e) => e.id) || [];

      const [pendingTimesheets, teamHoursThisMonth] = await Promise.all([
        prisma.timesheet.count({
          where: {
            userId: { in: employeeIds },
            status: TimesheetStatus.SUBMITTED,
          },
        }),
        prisma.timesheetEntry.aggregate({
          _sum: { hours: true },
          where: {
            timesheet: {
              userId: { in: employeeIds },
            },
            date: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        }),
      ]);

      stats = {
        teamMembers: employeeIds.length,
        pendingTimesheets,
        teamHoursThisMonth: teamHoursThisMonth._sum.hours || 0,
      };
    } else {
      // Employee sees their own statistics
      const [myTimesheets, myHoursThisMonth, myProjects] = await Promise.all([
        prisma.timesheet.count({
          where: { userId: currentUser.userId },
        }),
        prisma.timesheetEntry.aggregate({
          _sum: { hours: true },
          where: {
            timesheet: {
              userId: currentUser.userId,
            },
            date: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        }),
        prisma.projectMember.count({
          where: { userId: currentUser.userId },
        }),
      ]);

      stats = {
        myTimesheets,
        myHoursThisMonth: myHoursThisMonth._sum.hours || 0,
        myProjects,
      };
    }

    return c.json({ data: stats });
  } catch (error) {
    console.error('Get dashboard error:', error);
    return c.json({ error: 'Failed to get dashboard statistics' }, 500);
  }
});

// GET /reports/hours-by-project - Hours breakdown by project
reports.get('/hours-by-project', roleGuard(UserRole.ADMIN, UserRole.MANAGER), async (c) => {
  try {
    const startDate = c.req.query('startDate');
    const endDate = c.req.query('endDate');

    const where: any = {
      timesheet: {
        status: TimesheetStatus.APPROVED,
      },
    };

    if (startDate && endDate) {
      where.date = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    const entries = await prisma.timesheetEntry.findMany({
      where,
      include: {
        project: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    // Group by project
    const projectHours = entries.reduce((acc: any, entry) => {
      const projectId = entry.project.id;
      if (!acc[projectId]) {
        acc[projectId] = {
          project: entry.project,
          totalHours: 0,
          entries: 0,
        };
      }
      acc[projectId].totalHours += entry.hours;
      acc[projectId].entries += 1;
      return acc;
    }, {});

    const data = Object.values(projectHours);

    return c.json({ data });
  } catch (error) {
    console.error('Get hours by project error:', error);
    return c.json({ error: 'Failed to get project hours' }, 500);
  }
});

// GET /reports/hours-by-user - Hours breakdown by user
reports.get('/hours-by-user', roleGuard(UserRole.ADMIN, UserRole.MANAGER), async (c) => {
  try {
    const startDate = c.req.query('startDate');
    const endDate = c.req.query('endDate');
    const currentUser = c.get('user');

    const where: any = {
      status: TimesheetStatus.APPROVED,
    };

    if (startDate && endDate) {
      where.periodStart = {
        gte: new Date(startDate),
      };
      where.periodEnd = {
        lte: new Date(endDate),
      };
    }

    // Manager can only see their team
    if (currentUser.role === 'MANAGER') {
      const manager = await prisma.user.findUnique({
        where: { id: currentUser.userId },
        include: { employees: true },
      });
      where.userId = {
        in: manager?.employees.map((e) => e.id) || [],
      };
    }

    const timesheets = await prisma.timesheet.findMany({
      where,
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
      },
    });

    // Group by user
    const userHours = timesheets.reduce((acc: any, timesheet) => {
      const userId = timesheet.user.id;
      if (!acc[userId]) {
        acc[userId] = {
          user: timesheet.user,
          totalHours: 0,
          timesheets: 0,
        };
      }
      acc[userId].totalHours += timesheet.totalHours;
      acc[userId].timesheets += 1;
      return acc;
    }, {});

    const data = Object.values(userHours);

    return c.json({ data });
  } catch (error) {
    console.error('Get hours by user error:', error);
    return c.json({ error: 'Failed to get user hours' }, 500);
  }
});

// GET /reports/timesheet-status - Timesheet status summary
reports.get('/timesheet-status', roleGuard(UserRole.ADMIN, UserRole.MANAGER), async (c) => {
  try {
    const currentUser = c.get('user');

    const where: any = {};

    // Manager can only see their team
    if (currentUser.role === 'MANAGER') {
      const manager = await prisma.user.findUnique({
        where: { id: currentUser.userId },
        include: { employees: true },
      });
      where.userId = {
        in: manager?.employees.map((e) => e.id) || [],
      };
    }

    const [draft, submitted, approved, rejected, revisionRequested] = await Promise.all([
      prisma.timesheet.count({ where: { ...where, status: TimesheetStatus.DRAFT } }),
      prisma.timesheet.count({ where: { ...where, status: TimesheetStatus.SUBMITTED } }),
      prisma.timesheet.count({ where: { ...where, status: TimesheetStatus.APPROVED } }),
      prisma.timesheet.count({ where: { ...where, status: TimesheetStatus.REJECTED } }),
      prisma.timesheet.count({
        where: { ...where, status: TimesheetStatus.REVISION_REQUESTED },
      }),
    ]);

    return c.json({
      data: {
        draft,
        submitted,
        approved,
        rejected,
        revisionRequested,
        total: draft + submitted + approved + rejected + revisionRequested,
      },
    });
  } catch (error) {
    console.error('Get timesheet status error:', error);
    return c.json({ error: 'Failed to get timesheet status' }, 500);
  }
});

export default reports;
