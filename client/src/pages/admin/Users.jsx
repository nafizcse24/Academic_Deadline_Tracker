import { useState, useEffect } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import { TableRowSkeleton, TaskCardSkeleton } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Users,
  Mail,
  Search,
  ShieldCheck,
  GraduationCap,
  ToggleLeft,
  ToggleRight,
  Filter,
  UserPlus,
  Crown,
  Building,
  AlertCircle,
} from 'lucide-react';

function AdminUsers() {
  const { token, user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & Search
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Toggle user state dialog
  const [userToToggle, setUserToToggle] = useState(null);
  const [toggling, setToggling] = useState(false);

  // Add Admin modal (Super Admin only)
  const [createAdminOpen, setCreateAdminOpen] = useState(false);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [createAdminError, setCreateAdminError] = useState('');
  const [adminForm, setAdminForm] = useState({
    name: '',
    email: '',
    password: '',
    username: '',
    department: '',
  });

  const isSuperAdmin = currentUser?.role === 'super_admin';

  const fetchUsers = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUsers(data.data || []);
      } else {
        setError(data.message || 'Failed to fetch users from database');
      }
    } catch (err) {
      setError('Network error while fetching users. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [token]);

  const handleToggleActive = async () => {
    if (!userToToggle) return;
    setToggling(true);
    try {
      const res = await fetch(`/api/users/${userToToggle._id}/toggle-active`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update user status');
      }

      const newStatus = data.data.isActive ? 'Active' : 'Inactive';
      toast.success(`Account status for "${userToToggle.name}" updated to ${newStatus}.`);

      setUsers((prev) =>
        prev.map((u) => (u._id === userToToggle._id ? { ...u, isActive: data.data.isActive } : u))
      );
      setUserToToggle(null);
    } catch (err) {
      toast.error(err.message || 'Failed to update user status');
    } finally {
      setToggling(false);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setCreateAdminError('');

    if (!adminForm.name.trim() || !adminForm.email.trim() || !adminForm.password) {
      setCreateAdminError('Please provide name, email, and password');
      return;
    }

    if (adminForm.password.length < 6) {
      setCreateAdminError('Password must be at least 6 characters');
      return;
    }

    setCreatingAdmin(true);
    try {
      const res = await fetch('/api/users/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(adminForm),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to create administrator');
      }

      toast.success(`Administrator "${data.data.name}" (${data.data.email}) created successfully!`);
      setUsers((prev) => [data.data, ...prev]);
      setCreateAdminOpen(false);
      setAdminForm({
        name: '',
        email: '',
        password: '',
        username: '',
        department: '',
      });
    } catch (err) {
      setCreateAdminError(err.message);
    } finally {
      setCreatingAdmin(false);
    }
  };

  // Filter users locally
  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (statusFilter === 'active' && !u.isActive) return false;
    if (statusFilter === 'inactive' && u.isActive) return false;

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchName = u.name?.toLowerCase().includes(q);
      const matchEmail = u.email?.toLowerCase().includes(q);
      const matchDept = u.department?.toLowerCase().includes(q);
      const matchRoll = u.universityRoll?.toLowerCase().includes(q);
      const matchUser = u.username?.toLowerCase().includes(q);
      return matchName || matchEmail || matchDept || matchRoll || matchUser;
    }
    return true;
  });

  return (
    <PageContainer
      title="User Management"
      subtitle="Inspect and manage student and administrator accounts stored in MongoDB Atlas."
    >
      {/* Top Action Bar if Super Admin */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            Current role:{' '}
            <strong className="text-indigo-600 dark:text-indigo-400 capitalize">
              {isSuperAdmin ? 'Super Administrator' : 'Administrator'}
            </strong>
          </span>
          <p className="text-xs text-gray-400 dark:text-gray-500">
            {isSuperAdmin
              ? 'You have full authorization including the ability to add new administrators.'
              : 'Standard administrator account. Administrator creation requires Super Admin authorization.'}
          </p>
        </div>

        {isSuperAdmin && (
          <Button
            onClick={() => {
              setCreateAdminError('');
              setCreateAdminOpen(true);
            }}
            className="gap-2 shadow-md shadow-indigo-500/20 shrink-0"
          >
            <UserPlus size={16} />
            <span>Add New Admin</span>
          </Button>
        )}
      </div>

      {/* Search and Filters Toolbar */}
      <div className="bg-white dark:bg-gray-850 p-4 rounded-2xl border border-gray-200 dark:border-gray-750 shadow-xs mb-6 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, department, or roll..."
            className="w-full pl-10 pr-8 py-2 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100/70 dark:hover:bg-gray-750 focus:bg-white dark:focus:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xs font-bold"
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider">
            <Filter size={14} /> Filter:
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          >
            <option value="all">All Roles</option>
            <option value="student">Students</option>
            <option value="admin">Admins</option>
            <option value="super_admin">Super Admins</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Users Card / Container */}
      <Card className="!p-0 overflow-hidden shadow-xs dark:bg-gray-850 dark:border-gray-750">
        {loading ? (
          <div>
            {/* Mobile skeleton */}
            <div className="block md:hidden p-4 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <TaskCardSkeleton key={i} />
              ))}
            </div>
            {/* Desktop skeleton */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-750">
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">User</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Contact</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Role</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Department</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">Toggle Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  <TableRowSkeleton cols={6} rows={5} />
                </tbody>
              </table>
            </div>
          </div>
        ) : error ? (
          <div className="p-6">
            <ErrorState
              title="Failed to Load Users"
              message={error}
              onRetry={fetchUsers}
            />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Users}
              title="No users match your criteria"
              description={
                search || roleFilter !== 'all' || statusFilter !== 'all'
                  ? 'Try clearing or modifying your search query and filters.'
                  : 'No registered user accounts found in the database.'
              }
              actionText={search || roleFilter !== 'all' || statusFilter !== 'all' ? 'Reset Filters' : undefined}
              onAction={
                search || roleFilter !== 'all' || statusFilter !== 'all'
                  ? () => {
                      setSearch('');
                      setRoleFilter('all');
                      setStatusFilter('all');
                    }
                  : undefined
              }
            />
          </div>
        ) : (
          <>
            {/* Mobile Card List View (Phones & small screens) */}
            <div className="block md:hidden divide-y divide-gray-100 dark:divide-gray-800 p-3 space-y-3">
              {filteredUsers.map((u) => {
                const isUserSuperAdmin = u.role === 'super_admin';
                const isUserAdmin = u.role === 'admin';
                const isCurrent = u._id === currentUser?._id;
                const canToggle = isSuperAdmin ? !isCurrent : !isCurrent && !isUserSuperAdmin;

                return (
                  <div
                    key={u._id}
                    className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-750 p-3.5 shadow-2xs space-y-3"
                  >
                    {/* Header: Avatar, Name, Role badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 shadow-xs ${
                            isUserSuperAdmin
                              ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                              : isUserAdmin
                              ? 'bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                              : 'bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                          }`}
                        >
                          {(u.name || 'U')
                            .split(' ')
                            .filter(Boolean)
                            .map((n) => n[0])
                            .join('')
                            .substring(0, 2)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <span className="font-bold text-gray-900 dark:text-gray-100 block leading-tight truncate">
                            {u.name}
                            {isCurrent && (
                              <span className="ml-1 text-[10px] bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-400 px-1 py-0.2 rounded font-extrabold uppercase">
                                You
                              </span>
                            )}
                          </span>
                          <span className="text-[11px] text-gray-400 dark:text-gray-500 block truncate">
                            {u.universityRoll ? `Roll: ${u.universityRoll}` : u.username ? `@${u.username}` : ''}
                          </span>
                        </div>
                      </div>

                      {/* Role Badge */}
                      <div className="shrink-0">
                        {isUserSuperAdmin ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide uppercase border bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700">
                            <Crown size={11} className="text-amber-600 dark:text-amber-400" />
                            <span>Super</span>
                          </span>
                        ) : isUserAdmin ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide uppercase border bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
                            <ShieldCheck size={11} />
                            <span>Admin</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide uppercase border bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800">
                            <GraduationCap size={11} />
                            <span>Student</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Email & Department */}
                    <div className="space-y-1 text-xs text-gray-600 dark:text-gray-300 pt-1 border-t border-gray-100 dark:border-gray-750">
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail size={13} className="text-gray-400 dark:text-gray-500 shrink-0" />
                        <span className="truncate">{u.email}</span>
                      </div>
                      {u.department && (
                        <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                          <Building size={13} className="text-gray-400 dark:text-gray-500 shrink-0" />
                          <span>Dept: {u.department}</span>
                        </div>
                      )}
                    </div>

                    {/* Footer: Status indicator & Toggle Button */}
                    <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-750 gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide border ${
                          u.isActive !== false
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                            : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            u.isActive !== false ? 'bg-emerald-500' : 'bg-red-500'
                          }`}
                        />
                        <span>{u.isActive !== false ? 'Active' : 'Inactive'}</span>
                      </span>

                      <button
                        onClick={() => setUserToToggle(u)}
                        disabled={!canToggle}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                          !canToggle
                            ? 'opacity-40 cursor-not-allowed bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-600 border-gray-200 dark:border-gray-700'
                            : u.isActive !== false
                            ? 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/40'
                            : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                        }`}
                      >
                        {u.isActive !== false ? (
                          <>
                            <ToggleRight size={15} />
                            <span>Deactivate</span>
                          </>
                        ) : (
                          <>
                            <ToggleLeft size={15} />
                            <span>Activate</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-750">
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">User</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Contact</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Role</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Department</th>
                    <th className="px-5 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">Toggle Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filteredUsers.map((u) => {
                    const isUserSuperAdmin = u.role === 'super_admin';
                    const isUserAdmin = u.role === 'admin';
                    const isCurrent = u._id === currentUser?._id;
                    const canToggle = isSuperAdmin ? !isCurrent : !isCurrent && !isUserSuperAdmin;

                    return (
                      <tr key={u._id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/40 transition-colors">
                        {/* Name & Initials */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shadow-xs ${
                                isUserSuperAdmin
                                  ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                                  : isUserAdmin
                                  ? 'bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                                  : 'bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                              }`}
                            >
                              {(u.name || 'U')
                                .split(' ')
                                .filter(Boolean)
                                .map((n) => n[0])
                                .join('')
                                .substring(0, 2)
                                .toUpperCase()}
                            </div>
                            <div>
                              <span className="font-bold text-gray-900 dark:text-gray-100 block leading-tight">
                                {u.name}
                                {isCurrent && (
                                  <span className="ml-1.5 text-[10px] bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-400 px-1.5 py-0.5 rounded-sm font-extrabold uppercase">
                                    You
                                  </span>
                                )}
                              </span>
                              <span className="text-[11px] text-gray-400 dark:text-gray-500">
                                {u.universityRoll ? `Roll: ${u.universityRoll}` : u.username ? `@${u.username}` : ''}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Contact Email */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300 font-medium">
                            <Mail size={14} className="text-gray-400 dark:text-gray-500 shrink-0" />
                            <span>{u.email}</span>
                          </div>
                        </td>

                        {/* Role Badge */}
                        <td className="px-5 py-4">
                          {isUserSuperAdmin ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold tracking-wide uppercase border bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700 shadow-2xs">
                              <Crown size={13} className="text-amber-600 dark:text-amber-400" />
                              <span>Super Admin</span>
                            </span>
                          ) : isUserAdmin ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold tracking-wide uppercase border bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
                              <ShieldCheck size={13} />
                              <span>Admin</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold tracking-wide uppercase border bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800">
                              <GraduationCap size={13} />
                              <span>Student</span>
                            </span>
                          )}
                        </td>

                        {/* Department */}
                        <td className="px-5 py-4 text-xs text-gray-600 dark:text-gray-300 font-medium">
                          {u.department || 'Not specified'}
                        </td>

                        {/* Status */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide border ${
                              u.isActive !== false
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                                : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                u.isActive !== false ? 'bg-emerald-500' : 'bg-red-500'
                              }`}
                            />
                            <span>{u.isActive !== false ? 'Active' : 'Inactive'}</span>
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => setUserToToggle(u)}
                            disabled={!canToggle}
                            title={
                              isCurrent
                                ? 'Cannot modify your own account'
                                : isUserSuperAdmin && !isSuperAdmin
                                ? 'Super Admin status cannot be toggled by normal admins'
                                : u.isActive !== false
                                ? 'Deactivate account'
                                : 'Activate account'
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                              !canToggle
                                ? 'opacity-40 cursor-not-allowed bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-600 border-gray-200 dark:border-gray-750'
                                : u.isActive !== false
                                ? 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/40 cursor-pointer'
                                : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer'
                            }`}
                          >
                            {u.isActive !== false ? (
                              <>
                                <ToggleRight size={16} />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <ToggleLeft size={16} />
                                <span>Activate</span>
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      {/* ─── Add Admin Modal (Super Admin Only) ──────────────────────────────── */}
      {createAdminOpen && (
        <Modal
          isOpen={createAdminOpen}
          onClose={() => setCreateAdminOpen(false)}
          title="Add New Administrator"
          size="md"
        >
          <form onSubmit={handleCreateAdmin} className="space-y-4">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <Crown size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Super Admin Authorization:</strong> You are creating a new administrative account. This user will have full access to manage tasks, questions, courses, and announcements.
              </span>
            </div>

            {createAdminError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-400 font-semibold flex items-center gap-2">
                <AlertCircle size={15} className="text-red-500 shrink-0" />
                <span>{createAdminError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Dr. Alan Turing"
                value={adminForm.name}
                onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Official Email Address *
              </label>
              <input
                type="email"
                required
                placeholder="admin@university.edu"
                value={adminForm.email}
                onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Password * (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={adminForm.password}
                onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                  Department (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. CSE"
                  value={adminForm.department}
                  onChange={(e) => setAdminForm({ ...adminForm, department: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                  Username (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. aturing"
                  value={adminForm.username}
                  onChange={(e) => setAdminForm({ ...adminForm, username: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-750 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-750">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCreateAdminOpen(false)}
                disabled={creatingAdmin}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creatingAdmin} className="shadow-md shadow-indigo-500/20">
                {creatingAdmin ? 'Creating Admin...' : 'Create Admin Account'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ─── Toggle User Active State Confirmation Dialog ──────────────────────── */}
      <ConfirmDialog
        isOpen={!!userToToggle}
        onClose={() => setUserToToggle(null)}
        onConfirm={handleToggleActive}
        loading={toggling}
        title={userToToggle?.isActive !== false ? 'Deactivate User Account' : 'Activate User Account'}
        message={
          userToToggle
            ? `Are you sure you want to ${
                userToToggle.isActive !== false ? 'deactivate' : 'activate'
              } the account for ${userToToggle.name} (${userToToggle.email})? ${
                userToToggle.isActive !== false
                  ? 'Deactivated users will not be able to log in or access their academic dashboards.'
                  : 'The user will immediately regain access to their portal.'
              }`
            : ''
        }
        confirmText={
          userToToggle?.isActive !== false ? 'Yes, Deactivate' : 'Yes, Activate'
        }
        variant={userToToggle?.isActive !== false ? 'danger' : 'primary'}
      />
    </PageContainer>
  );
}

export default AdminUsers;
