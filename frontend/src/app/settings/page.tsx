'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, CircleUserRound, Fingerprint, KeyRound, LoaderCircle,
  Plus, RotateCcw, Search, ShieldCheck, Trash2, UserCog, UsersRound, X,
} from 'lucide-react';
import AppSidebar from '../../components/AppSidebar';
import AppUtilities from '../../components/AppUtilities';
import { API_BASE_URL } from '../../lib/api';

interface AccessProject { id: number; name: string; repository: string }
interface User { id: number; firstname: string; lastname: string; email: string; role: 'ADMIN' | 'MEMBER' | string; createdAt: string; projectAccess: { project: AccessProject }[] }

const initials = (user: User) => `${user.firstname.charAt(0)}${user.lastname.charAt(0)}`.toUpperCase();
const dateLabel = (value: string) => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));

export default function SettingsPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [projects, setProjects] = useState<AccessProject[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [form, setForm] = useState({ firstname: '', lastname: '', email: '', password: '', role: 'MEMBER' });
  const [assignmentDraft, setAssignmentDraft] = useState<Record<number, string>>({});
  const [actingOn, setActingOn] = useState<number | null>(null);

  const authHeaders = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    const savedToken = window.localStorage.getItem('quality_access_token');
    if (!savedToken) { router.replace('/'); return; }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(savedToken);
  }, [router]);

  useEffect(() => {
    if (!token) return;
    let mounted = true;
    const load = async () => {
      setError('');
      setForbidden(false);
      try {
        const [usersResponse, projectsResponse] = await Promise.all([
          axios.get<User[]>(`${API_BASE_URL}/users`, { headers: authHeaders }),
          axios.get<AccessProject[]>(`${API_BASE_URL}/projects`, { headers: authHeaders }),
        ]);
        if (mounted) { setUsers(usersResponse.data); setProjects(projectsResponse.data); }
      } catch (loadError) {
        if (!mounted) return;
        if (axios.isAxiosError(loadError) && loadError.response?.status === 403) setForbidden(true);
        else if (axios.isAxiosError(loadError) && loadError.response?.status === 401) { window.localStorage.removeItem('quality_access_token'); router.replace('/'); }
        else setError('The user directory could not be loaded. Confirm that the backend is running.');
      } finally {
        if (mounted) { setLoading(false); setRefreshing(false); }
      }
    };
    void load();
    return () => { mounted = false; };
    // authHeaders is derived from token and deliberately excluded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, refreshKey, router]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return users;
    return users.filter((user) => [user.firstname, user.lastname, user.email, user.role, ...user.projectAccess.map((access) => access.project.name)].join(' ').toLowerCase().includes(query));
  }, [search, users]);
  const admins = users.filter((user) => user.role === 'ADMIN').length;
  const members = users.filter((user) => user.role === 'MEMBER').length;
  const assigned = users.filter((user) => user.projectAccess.length > 0).length;

  const reportActionError = (actionError: unknown, fallback: string) => {
    setError(axios.isAxiosError(actionError) && actionError.response?.data?.error ? actionError.response.data.error : fallback);
  };
  const refresh = () => { setRefreshing(true); setRefreshKey((key) => key + 1); };

  const assignProject = async (userId: number) => {
    if (!token || !assignmentDraft[userId]) return;
    setActingOn(userId); setError(''); setNotice('');
    try {
      const response = await axios.post<{ project: AccessProject }>(`${API_BASE_URL}/users/assign-project`, { userId, projectId: Number(assignmentDraft[userId]) }, { headers: authHeaders });
      setUsers((current) => current.map((user) => user.id !== userId ? user : { ...user, projectAccess: user.projectAccess.some((access) => access.project.id === response.data.project.id) ? user.projectAccess : [...user.projectAccess, { project: response.data.project }] }));
      setAssignmentDraft((current) => ({ ...current, [userId]: '' }));
      setNotice('Project access assigned.');
    } catch (actionError) { reportActionError(actionError, 'This project could not be assigned.'); }
    finally { setActingOn(null); }
  };

  const removeProject = async (userId: number, projectId: number) => {
    if (!token) return;
    setActingOn(userId); setError(''); setNotice('');
    try {
      await axios.delete(`${API_BASE_URL}/users/${userId}/projects/${projectId}`, { headers: authHeaders });
      setUsers((current) => current.map((user) => user.id === userId ? { ...user, projectAccess: user.projectAccess.filter((access) => access.project.id !== projectId) } : user));
      setNotice('Project access removed.');
    } catch (actionError) { reportActionError(actionError, 'Project access could not be removed.'); }
    finally { setActingOn(null); }
  };

  const toggleRole = async (user: User) => {
    if (!token) return;
    const role = user.role === 'ADMIN' ? 'MEMBER' : 'ADMIN';
    if (!window.confirm(`Change ${user.firstname} ${user.lastname} to ${role.toLowerCase()}?`)) return;
    setActingOn(user.id); setError(''); setNotice('');
    try {
      await axios.patch(`${API_BASE_URL}/users/${user.id}`, { role }, { headers: authHeaders });
      setUsers((current) => current.map((item) => item.id === user.id ? { ...item, role } : item));
      setNotice('User role updated.');
    } catch (actionError) { reportActionError(actionError, 'The role could not be updated.'); }
    finally { setActingOn(null); }
  };

  const resetPassword = async (user: User) => {
    if (!token) return;
    const password = window.prompt(`Enter a new temporary password for ${user.firstname} (minimum 8 characters):`);
    if (!password) return;
    if (password.length < 8) { setError('The temporary password must contain at least 8 characters.'); return; }
    setActingOn(user.id); setError(''); setNotice('');
    try {
      await axios.post(`${API_BASE_URL}/users/${user.id}/reset-password`, { password }, { headers: authHeaders });
      setNotice('Temporary password updated.');
    } catch (actionError) { reportActionError(actionError, 'The password could not be reset.'); }
    finally { setActingOn(null); }
  };

  const deleteUser = async (user: User) => {
    if (!token || !window.confirm(`Delete ${user.firstname} ${user.lastname}? This cannot be undone.`)) return;
    setActingOn(user.id); setError(''); setNotice('');
    try {
      await axios.delete(`${API_BASE_URL}/users/${user.id}`, { headers: authHeaders });
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setNotice('User removed from the workspace.');
    } catch (actionError) { reportActionError(actionError, 'The user could not be deleted.'); }
    finally { setActingOn(null); }
  };

  const createUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setCreating(true); setCreateError('');
    try {
      const response = await axios.post<User>(`${API_BASE_URL}/users`, form, { headers: authHeaders });
      setUsers((current) => [{ ...response.data, projectAccess: [] }, ...current]);
      setForm({ firstname: '', lastname: '', email: '', password: '', role: 'MEMBER' });
      setInviteOpen(false); setNotice('Workspace account created.');
    } catch (actionError) {
      setCreateError(axios.isAxiosError(actionError) && actionError.response?.data?.error ? actionError.response.data.error : 'The user could not be created.');
    } finally { setCreating(false); }
  };

  if (!token) return <main className="settings-boot" aria-label="Loading access settings" />;

  return <div className="settings-shell"><AppSidebar active="settings" /><main className="settings-main">
    <header className="settings-topbar"><div><p>WORKSPACE GOVERNANCE</p><h1>Settings</h1></div><AppUtilities onRefresh={refresh} refreshing={refreshing} /></header>
    <section className="settings-intro"><div><p className="settings-kicker"><Fingerprint size={13} />ACCESS CONTROL</p><h2>Know who can see and change quality signals.</h2><p>The user directory is the control plane for roles and project visibility.</p></div>{!forbidden && <button className="settings-primary-button" onClick={() => { setCreateError(''); setInviteOpen(true); }}><Plus size={14} />Add user</button>}</section>
    {error && <div className="settings-alert"><AlertTriangle size={16} />{error}<button onClick={() => setError('')}>Dismiss</button></div>}
    {notice && <div className="settings-notice"><CheckCircle2 size={16} />{notice}<button onClick={() => setNotice('')}>Dismiss</button></div>}
    {forbidden ? <section className="settings-forbidden"><span><ShieldCheck size={23} /></span><h2>Administrator access required</h2><p>Your account can use the quality workspace, but only administrators can view the access directory.</p><button className="settings-secondary-button" onClick={() => router.push('/')}>Return to dashboard</button></section> : <>
      <section className="access-metrics"><article className="access-metric"><span><UsersRound size={14} />Total people</span><strong>{users.length}</strong><small>workspace accounts</small></article><article className="access-metric"><span><ShieldCheck size={14} />Administrators</span><strong>{admins}</strong><small>full workspace access</small></article><article className="access-metric"><span><CircleUserRound size={14} />Members</span><strong>{members}</strong><small>project-scoped access</small></article><article className="access-metric"><span><CheckCircle2 size={14} />Assigned</span><strong>{assigned}</strong><small>people with projects</small></article></section>
      <section className="settings-workspace"><article className="people-directory"><div className="directory-heading"><div><p className="settings-kicker"><UsersRound size={13} />PEOPLE DIRECTORY</p><h2>Users and roles</h2><span>Visibility and responsibility across the workspace.</span></div><span className="directory-count">{filteredUsers.length} shown</span></div><div className="directory-toolbar"><div className="directory-search"><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, role…" /></div><span className="directory-filter">Role · all</span></div><div className="people-list">{loading ? <div className="directory-loading">{Array.from({ length: 4 }).map((_, index) => <i key={index} />)}</div> : filteredUsers.length ? filteredUsers.map((user) => <div className="person-row" key={user.id}><span className={`person-avatar ${user.role === 'ADMIN' ? 'person-avatar-admin' : ''}`}>{initials(user)}</span><div className="person-main"><div className="person-name"><h3>{user.firstname} {user.lastname}</h3><span className={`role-badge ${user.role === 'ADMIN' ? 'admin' : 'member'}`}>{user.role}</span></div><p>{user.email}</p><small>Joined {dateLabel(user.createdAt)}</small></div><div className="person-projects"><p>Project access</p><div>{user.role === 'ADMIN' ? <span>All projects</span> : user.projectAccess.length ? user.projectAccess.map((access) => <button type="button" className="project-access-chip" key={access.project.id} onClick={() => void removeProject(user.id, access.project.id)} disabled={actingOn === user.id} title="Remove this project access">{access.project.name}<X size={10} /></button>) : <em>No projects assigned</em>}</div></div><div className="person-controls"><div className="person-assign">{user.role !== 'ADMIN' && projects.length ? <><select value={assignmentDraft[user.id] ?? ''} onChange={(event) => setAssignmentDraft((current) => ({ ...current, [user.id]: event.target.value }))} aria-label="Assign project"><option value="">Assign project</option>{projects.filter((project) => !user.projectAccess.some((access) => access.project.id === project.id)).map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select><button type="button" onClick={() => void assignProject(user.id)} disabled={!assignmentDraft[user.id] || actingOn === user.id} aria-label="Assign project">{actingOn === user.id ? <LoaderCircle size={13} className="spin" /> : <Plus size={13} />}</button></> : <span className="directory-filter">{user.role === 'ADMIN' ? 'Workspace admin' : 'No projects'}</span>}</div><div className="person-actions"><button type="button" onClick={() => void toggleRole(user)} disabled={actingOn === user.id} title="Change role" aria-label={`Change role for ${user.firstname}`}><UserCog size={12} /></button><button type="button" onClick={() => void resetPassword(user)} disabled={actingOn === user.id} title="Reset password" aria-label={`Reset password for ${user.firstname}`}><RotateCcw size={12} /></button><button type="button" onClick={() => void deleteUser(user)} disabled={actingOn === user.id} title="Delete user" aria-label={`Delete ${user.firstname}`}><Trash2 size={12} /></button></div></div></div>) : <div className="directory-empty"><UsersRound size={22} /><h3>{users.length ? 'No users match this search' : 'No users found'}</h3><p>{users.length ? 'Try another name, email, or role.' : 'The backend has not returned any workspace users yet.'}</p></div>}</div></article><aside className="policy-panel"><div className="policy-heading"><span><ShieldCheck size={16} /></span><div><p className="settings-kicker">ROLE MODEL</p><h2>Access policy</h2></div></div><div className="policy-card policy-admin"><span><ShieldCheck size={14} /></span><div><h3>Administrator</h3><p>Can manage users, projects, assignments, tickets, and workspace data.</p></div></div><div className="policy-card policy-member"><span><CircleUserRound size={14} /></span><div><h3>Member</h3><p>Can inspect only the projects assigned to their account.</p></div></div><div className="policy-note"><Fingerprint size={14} /><span>Project access is enforced by the backend on every protected request.</span></div></aside></section>
    </>}
    {inviteOpen && <div className="invite-backdrop" onMouseDown={() => setInviteOpen(false)}><form className="invite-drawer" onSubmit={createUser} onMouseDown={(event) => event.stopPropagation()}><div className="invite-heading"><div><p className="settings-kicker"><UsersRound size={13} />NEW WORKSPACE USER</p><h2>Add a user</h2><span>Create an account and choose its workspace role.</span></div><button type="button" className="invite-close" onClick={() => setInviteOpen(false)} aria-label="Close add user form"><X size={18} /></button></div><div className="invite-form-grid"><label>First name<input required value={form.firstname} onChange={(event) => setForm({ ...form, firstname: event.target.value })} /></label><label>Last name<input required value={form.lastname} onChange={(event) => setForm({ ...form, lastname: event.target.value })} /></label></div><label>Email<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label><label>Temporary password<input required minLength={8} type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label><label>Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="MEMBER">Member</option><option value="ADMIN">Administrator</option></select></label>{createError && <p className="settings-alert">{createError}</p>}<button className="invite-submit" type="submit" disabled={creating}><span>{creating ? 'Creating account…' : 'Create account'}</span>{creating ? <KeyRound size={14} /> : <Plus size={14} />}</button></form></div>}
  </main></div>;
}
