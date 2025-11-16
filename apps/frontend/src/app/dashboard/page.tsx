'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/lib/store';
import api from '@/lib/api';
import { Clock, CheckCircle, AlertCircle, TrendingUp } from 'lucide-react';

interface DashboardStats {
  totalUsers?: number;
  totalProjects?: number;
  totalDepartments?: number;
  pendingTimesheets?: number;
  approvedTimesheets?: number;
  totalHoursThisMonth?: number;
  teamMembers?: number;
  teamHoursThisMonth?: number;
  myTimesheets?: number;
  myHoursThisMonth?: number;
  myProjects?: number;
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      const response = await api.get('/reports/dashboard');
      setStats(response.data.data);
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderAdminStats = () => (
    <>
      <StatCard
        title="Total Users"
        value={stats.totalUsers || 0}
        icon={<TrendingUp className="text-blue-600" size={24} />}
        color="blue"
      />
      <StatCard
        title="Active Projects"
        value={stats.totalProjects || 0}
        icon={<Clock className="text-green-600" size={24} />}
        color="green"
      />
      <StatCard
        title="Pending Approvals"
        value={stats.pendingTimesheets || 0}
        icon={<AlertCircle className="text-yellow-600" size={24} />}
        color="yellow"
      />
      <StatCard
        title="Hours This Month"
        value={`${stats.totalHoursThisMonth || 0}h`}
        icon={<CheckCircle className="text-purple-600" size={24} />}
        color="purple"
      />
    </>
  );

  const renderManagerStats = () => (
    <>
      <StatCard
        title="Team Members"
        value={stats.teamMembers || 0}
        icon={<TrendingUp className="text-blue-600" size={24} />}
        color="blue"
      />
      <StatCard
        title="Pending Approvals"
        value={stats.pendingTimesheets || 0}
        icon={<AlertCircle className="text-yellow-600" size={24} />}
        color="yellow"
      />
      <StatCard
        title="Team Hours This Month"
        value={`${stats.teamHoursThisMonth || 0}h`}
        icon={<CheckCircle className="text-purple-600" size={24} />}
        color="purple"
      />
    </>
  );

  const renderEmployeeStats = () => (
    <>
      <StatCard
        title="My Timesheets"
        value={stats.myTimesheets || 0}
        icon={<Clock className="text-blue-600" size={24} />}
        color="blue"
      />
      <StatCard
        title="My Projects"
        value={stats.myProjects || 0}
        icon={<TrendingUp className="text-green-600" size={24} />}
        color="green"
      />
      <StatCard
        title="Hours This Month"
        value={`${stats.myHoursThisMonth || 0}h`}
        icon={<CheckCircle className="text-purple-600" size={24} />}
        color="purple"
      />
    </>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Welcome back, {user?.firstName}!
        </h1>
        <p className="text-gray-600 mt-2">
          Here's an overview of your timesheet activities
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {user?.role === 'ADMIN' && renderAdminStats()}
        {user?.role === 'MANAGER' && renderManagerStats()}
        {user?.role === 'EMPLOYEE' && renderEmployeeStats()}
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
          <div className="space-y-2">
            <QuickActionButton href="/timesheets/new" label="Create New Timesheet" />
            <QuickActionButton href="/timesheets" label="View My Timesheets" />
            {(user?.role === 'ADMIN' || user?.role === 'MANAGER') && (
              <QuickActionButton href="/timesheets?status=SUBMITTED" label="Review Pending Timesheets" />
            )}
          </div>
        </div>

        <div className="card">
          <h2 className="text-xl font-semibold mb-4">Recent Activity</h2>
          <p className="text-gray-600">No recent activity</p>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
        </div>
        <div className={`p-3 bg-${color}-100 rounded-full`}>{icon}</div>
      </div>
    </div>
  );
}

function QuickActionButton({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      className="block w-full text-left px-4 py-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
    >
      {label}
    </a>
  );
}
