import { PrismaClient, UserRole, ProjectStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Clean existing data
  await prisma.auditLog.deleteMany();
  await prisma.approvalHistory.deleteMany();
  await prisma.timesheetEntry.deleteMany();
  await prisma.timesheet.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();

  // Create Departments
  const departments = await Promise.all([
    prisma.department.create({
      data: {
        name: 'Engineering',
        description: 'Software development and engineering team',
      },
    }),
    prisma.department.create({
      data: {
        name: 'Design',
        description: 'UI/UX and graphic design team',
      },
    }),
    prisma.department.create({
      data: {
        name: 'Marketing',
        description: 'Marketing and communications team',
      },
    }),
  ]);

  console.log('✅ Created departments');

  // Create Users
  const hashedPassword = await bcrypt.hash('password123', 10);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@company.com',
      password: hashedPassword,
      firstName: 'System',
      lastName: 'Admin',
      role: UserRole.ADMIN,
      departmentId: departments[0].id,
    },
  });

  const manager1 = await prisma.user.create({
    data: {
      email: 'manager1@company.com',
      password: hashedPassword,
      firstName: 'John',
      lastName: 'Manager',
      role: UserRole.MANAGER,
      departmentId: departments[0].id,
    },
  });

  const manager2 = await prisma.user.create({
    data: {
      email: 'manager2@company.com',
      password: hashedPassword,
      firstName: 'Jane',
      lastName: 'Manager',
      role: UserRole.MANAGER,
      departmentId: departments[1].id,
    },
  });

  const employees = await Promise.all([
    prisma.user.create({
      data: {
        email: 'employee1@company.com',
        password: hashedPassword,
        firstName: 'Alice',
        lastName: 'Developer',
        role: UserRole.EMPLOYEE,
        departmentId: departments[0].id,
        managerId: manager1.id,
      },
    }),
    prisma.user.create({
      data: {
        email: 'employee2@company.com',
        password: hashedPassword,
        firstName: 'Bob',
        lastName: 'Developer',
        role: UserRole.EMPLOYEE,
        departmentId: departments[0].id,
        managerId: manager1.id,
      },
    }),
    prisma.user.create({
      data: {
        email: 'employee3@company.com',
        password: hashedPassword,
        firstName: 'Charlie',
        lastName: 'Designer',
        role: UserRole.EMPLOYEE,
        departmentId: departments[1].id,
        managerId: manager2.id,
      },
    }),
  ]);

  console.log('✅ Created users');

  // Create Projects
  const projects = await Promise.all([
    prisma.project.create({
      data: {
        code: 'PROJ-001',
        name: 'E-Commerce Platform',
        description: 'Building a new e-commerce platform',
        status: ProjectStatus.ACTIVE,
        departmentId: departments[0].id,
        startDate: new Date('2024-01-01'),
      },
    }),
    prisma.project.create({
      data: {
        code: 'PROJ-002',
        name: 'Mobile App Redesign',
        description: 'Redesigning the mobile application',
        status: ProjectStatus.ACTIVE,
        departmentId: departments[1].id,
        startDate: new Date('2024-02-01'),
      },
    }),
    prisma.project.create({
      data: {
        code: 'PROJ-003',
        name: 'Internal Tools',
        description: 'Development of internal productivity tools',
        status: ProjectStatus.ACTIVE,
        departmentId: departments[0].id,
        startDate: new Date('2024-03-01'),
      },
    }),
  ]);

  console.log('✅ Created projects');

  // Assign project members
  await Promise.all([
    prisma.projectMember.create({
      data: {
        projectId: projects[0].id,
        userId: employees[0].id,
        role: 'Full Stack Developer',
        hourlyRate: 75.0,
      },
    }),
    prisma.projectMember.create({
      data: {
        projectId: projects[0].id,
        userId: employees[1].id,
        role: 'Backend Developer',
        hourlyRate: 70.0,
      },
    }),
    prisma.projectMember.create({
      data: {
        projectId: projects[1].id,
        userId: employees[2].id,
        role: 'UI/UX Designer',
        hourlyRate: 65.0,
      },
    }),
    prisma.projectMember.create({
      data: {
        projectId: projects[2].id,
        userId: employees[0].id,
        role: 'Lead Developer',
        hourlyRate: 80.0,
      },
    }),
  ]);

  console.log('✅ Created project members');

  // Create sample timesheets
  const startDate = new Date('2024-11-11');
  const endDate = new Date('2024-11-17');

  const timesheet1 = await prisma.timesheet.create({
    data: {
      userId: employees[0].id,
      periodStart: startDate,
      periodEnd: endDate,
      status: 'SUBMITTED',
      submittedAt: new Date(),
      totalHours: 40,
    },
  });

  // Add timesheet entries
  const entries = [];
  for (let i = 0; i < 5; i++) {
    const date = new Date(startDate);
    date.setDate(date.getDate() + i);

    entries.push(
      prisma.timesheetEntry.create({
        data: {
          timesheetId: timesheet1.id,
          projectId: projects[0].id,
          date: date,
          hours: 8,
          description: `Development work on day ${i + 1}`,
          taskType: 'Development',
        },
      })
    );
  }

  await Promise.all(entries);

  console.log('✅ Created sample timesheets');

  console.log('\n🎉 Database seeding completed!');
  console.log('\n📝 Login credentials:');
  console.log('Admin: admin@company.com / password123');
  console.log('Manager: manager1@company.com / password123');
  console.log('Employee: employee1@company.com / password123');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
