'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowUpRight, BarChart3, Check, ChevronDown, CircleDot, Clock3, GitBranch, GitCommit, GitPullRequest, Layers3, Mail, Plus, RefreshCw, Save, Send, ShieldCheck, Sparkles, TicketCheck, UsersRound, Workflow, X } from 'lucide-react';
import AppSidebar from '../../components/AppSidebar';
import AppUtilities from '../../components/AppUtilities';
import type { Review } from '../../types';

import { API_BASE_URL } from '../../lib/api';

interface ProjectMember { id: number; firstname: string; lastname: string; email: string; role: string }
interface Project { id: number; name: string; repository: string; createdAt?: string; pushCount?: number; notificationEmails?: string | null; notifyOnReview?: boolean; notifyOnFailure?: boolean; team?: ProjectMember[]; counts?: { pushes: number; reviews: number; tickets: number; workflows: number; team: number }; _count?: { tickets: number; reviews?: number } }
interface Ticket { id: number; projectId: number; title: string; severity: string; status: string; category: string; createdAt: string; project?: Project }
interface WorkflowLog { id: number; projectId: number; workflowName?: string | null; status: string; source: string; createdAt: string; project?: Project; githubEvent?: { eventType?: string | null; branch?: string | null; author?: string | null } | null }

const formatDate = (value?: string) => value ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—';
const formatShortDate = (value?: string) => value ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(value)) : '—';
const statusText = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

function postureScore(reviews: Review[], tickets: Ticket[], logs: WorkflowLog[]) {
  if (!reviews.length && !tickets.length && !logs.length) return 0;
  const critical = tickets.filter((ticket) => ['CRITICAL', 'HIGH'].includes(ticket.severity) && !['RESOLVED', 'CLOSED'].includes(ticket.status)).length;
  const medium = tickets.filter((ticket) => ticket.severity === 'MEDIUM' && !['RESOLVED', 'CLOSED'].includes(ticket.status)).length;
  const failed = logs.filter((log) => ['FAILED', 'FAILURE'].includes(log.status)).length;
  return Math.max(0, Math.min(99, 100 - critical * 12 - medium * 4 - failed * 3 + Math.min(reviews.length, 4)));
}

function PostureRing({ score }: { score: number }) {
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  const progress = circumference * (score / 100);
  return <div className="project-posture-ring"><svg viewBox="0 0 160 160" aria-label={`Project quality posture ${score} out of 100`} role="img"><circle cx="80" cy="80" r={radius} className="project-ring-track" /><circle cx="80" cy="80" r={radius} className="project-ring-progress" style={{ strokeDasharray: `${progress} ${circumference - progress}` }} /></svg><div><strong>{score || '—'}</strong><span>{score ? 'posture' : 'awaiting data'}</span></div></div>;
}

function PulseChart({ values }: { values: number[] }) {
  const width = 760;
  const height = 190;
  const points = values.map((value, index) => [30 + (index / Math.max(values.length - 1, 1)) * 700, 158 - value * 1.25]);
  const line = points.map(([x, y], index) => `${index ? 'L' : 'M'} ${x} ${y}`).join(' ');
  const area = `${line} L 730 170 L 30 170 Z`;
  return <div className="project-pulse-chart"><svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Project quality pulse over recent activity"><defs><linearGradient id="projectPulseFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#c8ff00" stopOpacity=".22" /><stop offset="1" stopColor="#c8ff00" stopOpacity="0" /></linearGradient></defs>{[30, 76, 122, 168].map((y) => <line key={y} x1="30" x2="730" y1={y} y2={y} className="project-chart-grid" />)}<path d={area} fill="url(#projectPulseFill)" /><path d={line} className="project-pulse-line" />{points.map(([x, y], index) => <circle key={index} cx={x} cy={y} r="3.5" className="project-pulse-dot" />)}</svg><div className="project-chart-labels"><span>30 days ago</span><span>15 days ago</span><span>Today</span></div></div>;
}

export default function ProjectsPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [logs, setLogs] = useState<WorkflowLog[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', repository: '' });
  const [notificationEmails, setNotificationEmails] = useState('');
  const [notifyOnReview, setNotifyOnReview] = useState(true);
  const [notifyOnFailure, setNotifyOnFailure] = useState(true);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [notificationNotice, setNotificationNotice] = useState('');

  useEffect(() => {
    const savedToken = window.localStorage.getItem('quality_access_token');
    if (!savedToken) { router.replace('/'); return; }
    // Authentication state is restored once from browser storage on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setIsAdmin(JSON.parse(window.localStorage.getItem('quality_user') || '{}').role === 'ADMIN'); } catch { setIsAdmin(false); }
    setToken(savedToken);
  }, [router]);

  useEffect(() => {
    if (!token) return;
    let mounted = true;
    const headers = { Authorization: `Bearer ${token}` };
    const load = async () => {
      setError('');
      try {
        const [projectResponse, reviewResponse, ticketResponse, logResponse] = await Promise.all([
          axios.get<Project[]>(`${API_BASE_URL}/projects`, { headers }),
          axios.get<Review[]>(`${API_BASE_URL}/reviews`, { headers }),
          axios.get<Ticket[]>(`${API_BASE_URL}/tickets`, { headers }),
          axios.get<WorkflowLog[]>(`${API_BASE_URL}/logs`, { headers }),
        ]);
        if (!mounted) return;
        setProjects(projectResponse.data);
        setReviews(reviewResponse.data);
        setTickets(ticketResponse.data);
        setLogs(logResponse.data);
        setSelectedId((current) => {
          const saved = window.localStorage.getItem('quality_selected_project');
          if (saved && projectResponse.data.some((project) => String(project.id) === saved)) return saved;
          return current && projectResponse.data.some((project) => String(project.id) === current) ? current : projectResponse.data[0] ? String(projectResponse.data[0].id) : '';
        });
      } catch (loadError) {
        if (!mounted) return;
        if (axios.isAxiosError(loadError) && loadError.response?.status === 401) { window.localStorage.removeItem('quality_access_token'); router.replace('/'); return; }
        setError('Project intelligence could not be loaded. Confirm that the backend is running and your account has project access.');
      } finally {
        if (mounted) { setLoading(false); setRefreshing(false); }
      }
    };
    void load();
    return () => { mounted = false; };
  }, [token, refreshKey, router]);

  const project = projects.find((item) => String(item.id) === selectedId) ?? projects[0];
  useEffect(() => {
    if (!selectedId) return;
    window.localStorage.setItem('quality_selected_project', selectedId);
    window.dispatchEvent(new Event('quality-project-change'));
  }, [selectedId]);
  useEffect(() => {
    if (!token || !project?.id) return;
    let active = true;
    axios.get<Project>(`${API_BASE_URL}/projects/${project.id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => { if (active) setProjects((current) => current.map((item) => item.id === project.id ? { ...item, ...response.data } : item)); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [token, project?.id]);
  useEffect(() => {
    // The form draft follows the newly selected project.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNotificationEmails(project?.notificationEmails || '');
    setNotifyOnReview(project?.notifyOnReview ?? true);
    setNotifyOnFailure(project?.notifyOnFailure ?? true);
    setNotificationNotice('');
  }, [project?.id, project?.notificationEmails, project?.notifyOnFailure, project?.notifyOnReview]);
  const projectReviews = useMemo(() => project ? reviews.filter((review) => review.projectId === project.id) : [], [project, reviews]);
  const projectTickets = useMemo(() => project ? tickets.filter((ticket) => ticket.projectId === project.id || ticket.project?.id === project.id) : [], [project, tickets]);
  const projectLogs = useMemo(() => project ? logs.filter((log) => log.projectId === project.id) : [], [project, logs]);
  const score = postureScore(projectReviews, projectTickets, projectLogs);
  const openTickets = projectTickets.filter((ticket) => !['RESOLVED', 'CLOSED'].includes(ticket.status));
  const criticalTickets = openTickets.filter((ticket) => ['CRITICAL', 'HIGH'].includes(ticket.severity));
  const failedRuns = projectLogs.filter((log) => ['FAILED', 'FAILURE'].includes(log.status)).length;
  const successfulRuns = projectLogs.filter((log) => ['SUCCESS', 'COMPLETED'].includes(log.status)).length;
  const successRate = projectLogs.length ? Math.round((successfulRuns / projectLogs.length) * 100) : 0;
  const pulseValues = useMemo(() => {
    const counts = Array.from({ length: 12 }, (_, index) => {
      const start = new Date().getTime() - (11 - index) * 3 * 86400000;
      const end = start + 3 * 86400000;
      return [...projectReviews.map((item) => item.createdAt), ...projectTickets.map((item) => item.createdAt), ...projectLogs.map((item) => item.createdAt)].filter((date) => new Date(date).getTime() >= start && new Date(date).getTime() < end).length;
    });
    const maximum = Math.max(...counts, 0);
    return maximum ? counts.map((count) => Math.round(count / maximum * 100)) : counts;
  }, [projectReviews, projectTickets, projectLogs]);
  const totalSignals = projectReviews.length + projectLogs.length + projectTickets.length;
  const timeline = useMemo(() => [...projectReviews.map((review) => ({ date: review.createdAt, icon: GitPullRequest, title: `AI review completed for PR #${review.prNumber}`, detail: review.senderName, tone: 'lime' })), ...projectLogs.map((log) => ({ date: log.createdAt, icon: Workflow, title: `${log.workflowName || 'Workflow'} ${statusText(log.status).toLowerCase()}`, detail: log.githubEvent?.branch || log.source, tone: ['FAILED', 'FAILURE'].includes(log.status) ? 'red' : 'blue' })), ...projectTickets.map((ticket) => ({ date: ticket.createdAt, icon: TicketCheck, title: `Ticket opened: ${ticket.title}`, detail: `${ticket.severity} · ${ticket.category}`, tone: ticket.severity === 'HIGH' ? 'red' : 'amber' }))].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5), [projectReviews, projectLogs, projectTickets]);

  const refresh = () => { setRefreshing(true); setRefreshKey((key) => key + 1); };
  const createProject = async () => {
    if (!token || !createForm.name.trim() || !createForm.repository.trim()) return;
    setCreating(true); setError('');
    try {
      const response = await axios.post<Project>(`${API_BASE_URL}/projects`, createForm, { headers: { Authorization: `Bearer ${token}` } });
      setProjects((current) => [response.data, ...current]);
      setSelectedId(String(response.data.id));
      setCreateForm({ name: '', repository: '' });
      setCreateOpen(false);
    } catch (createError) {
      setError(axios.isAxiosError(createError) ? createError.response?.data?.error || 'Project could not be connected.' : 'Project could not be connected.');
    } finally { setCreating(false); }
  };
  const saveNotifications = async () => {
    if (!token || !project) return;
    setSavingNotifications(true); setNotificationNotice('');
    try {
      const response = await axios.patch<Project>(`${API_BASE_URL}/projects/${project.id}`, { notificationEmails, notifyOnReview, notifyOnFailure }, { headers: { Authorization: `Bearer ${token}` } });
      setProjects((current) => current.map((item) => item.id === project.id ? { ...item, ...response.data } : item));
      setNotificationNotice('Notification settings saved.');
    } catch (saveError) {
      setNotificationNotice(axios.isAxiosError(saveError) ? saveError.response?.data?.error || 'Settings could not be saved.' : 'Settings could not be saved.');
    } finally { setSavingNotifications(false); }
  };
  const testNotification = async () => {
    if (!token || !project) return;
    setSavingNotifications(true); setNotificationNotice('');
    try {
      await saveNotifications();
      await axios.post(`${API_BASE_URL}/projects/${project.id}/test-notification`, {}, { headers: { Authorization: `Bearer ${token}` } });
      setNotificationNotice('Test email sent through n8n.');
    } catch (testError) {
      setNotificationNotice(axios.isAxiosError(testError) ? testError.response?.data?.error || 'Test email could not be sent.' : 'Test email could not be sent.');
    } finally { setSavingNotifications(false); }
  };
  if (!token) return <main className="projects-boot" aria-label="Loading project stats" />;

  return <div className="projects-shell">
      <AppSidebar active="projects" />
    <main className="projects-main">
      <header className="projects-topbar"><div><p>ENGINEERING INTELLIGENCE</p><h1>Project stats</h1></div><AppUtilities onRefresh={refresh} refreshing={refreshing} /></header>
      <section className="project-selector-row"><div><p className="project-kicker"><Layers3 size={13} />REPOSITORY PROFILE</p><h2>Understand what is happening inside a project.</h2><p>Quality, delivery, and automation signals in one engineering view.</p></div><div className="project-selector-actions"><label className="project-select"><span>Project</span><select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} disabled={!projects.length}><option value="">Select project</option>{projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><ChevronDown size={15} /></label>{isAdmin && <button className="project-add-button" onClick={() => setCreateOpen(true)}><Plus size={14} />Connect repository</button>}</div></section>
      {createOpen && <section className="project-connect-card"><div><p className="project-kicker"><GitBranch size={13} />NEW PROJECT</p><h2>Connect a GitHub repository</h2><p>Use a GitHub URL or owner/repository. Webhook events will attach automatically.</p></div><div className="project-connect-fields"><label><span>Project name</span><input value={createForm.name} onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })} placeholder="Customer portal" /></label><label><span>GitHub repository</span><input value={createForm.repository} onChange={(event) => setCreateForm({ ...createForm, repository: event.target.value })} placeholder="owner/repository" /></label><div><button onClick={() => setCreateOpen(false)}><X size={14} />Cancel</button><button className="primary" disabled={creating || !createForm.name.trim() || !createForm.repository.trim()} onClick={createProject}><Plus size={14} />{creating ? 'Connecting...' : 'Connect'}</button></div></div></section>}
      {error && <div className="projects-error"><AlertTriangle size={16} />{error}<button onClick={refresh}>Retry</button></div>}
      {loading ? <section className="project-loading-grid">{Array.from({ length: 6 }).map((_, index) => <i key={index} />)}</section> : !project ? <section className="project-empty"><span><GitBranch size={22} /></span><p className="project-kicker">NO PROJECT CONTEXT</p><h2>Your project cockpit is ready.</h2><p>Create or connect a project from the backend and its quality signals will appear here automatically.</p><button onClick={refresh}><RefreshCw size={14} />Check again</button></section> : <>
        <section className="project-identity-card"><div className="project-identity"><span className="project-monogram"><GitBranch size={22} /></span><div><p className="project-kicker">ACTIVE PROJECT</p><h2>{project.name}</h2><a href={`https://github.com/${project.repository}`} target="_blank" rel="noreferrer">{project.repository}<ArrowUpRight size={13} /></a></div></div><div className="project-identity-meta"><span><GitCommit size={14} />{project.pushCount || 0} pushes tracked</span><span><UsersRound size={14} />{project.team?.length || 0} assigned members</span><span><CircleDot size={14} />{projectReviews.length ? 'Signals connected' : 'Waiting for first signal'}</span></div><PostureRing score={score} /></section>
        {isAdmin && <section className="project-notification-card"><div className="project-notification-heading"><span><Mail size={18} /></span><div><p className="project-kicker">NOTIFICATION ROUTING</p><h2>Email alerts through n8n</h2><p>Control recipients and choose which engineering events send an email.</p></div></div><div className="project-notification-form"><label className="notification-email-field"><span>Recipients</span><input value={notificationEmails} onChange={(event) => setNotificationEmails(event.target.value)} placeholder="lead@example.com, qa@example.com" /><small>Separate multiple addresses with commas.</small></label><div className="notification-switches"><label><input type="checkbox" checked={notifyOnReview} onChange={(event) => setNotifyOnReview(event.target.checked)} /><span><b>Pull request reviews</b><small>AI review and generated TNR</small></span></label><label><input type="checkbox" checked={notifyOnFailure} onChange={(event) => setNotifyOnFailure(event.target.checked)} /><span><b>Workflow failures</b><small>Failure analysis and quality ticket</small></span></label></div><div className="notification-actions"><span>{notificationNotice}</span><button onClick={saveNotifications} disabled={savingNotifications}><Save size={14} />Save</button><button className="primary" onClick={testNotification} disabled={savingNotifications || !notificationEmails.trim()}><Send size={14} />Send test</button></div></div></section>}
        <section className="project-signal-grid"><article className="project-signal-card signal-primary"><div className="project-signal-icon"><GitPullRequest size={16} /></div><p>AI reviews</p><strong>{projectReviews.length}</strong><span>{projectReviews.length ? 'reviews analyzed' : 'no reviews yet'}</span></article><article className="project-signal-card"><div className="project-signal-icon"><TicketCheck size={16} /></div><p>Open tickets</p><strong>{openTickets.length}</strong><span className={criticalTickets.length ? 'signal-negative' : ''}>{criticalTickets.length ? `${criticalTickets.length} critical` : 'No critical risk'}</span></article><article className="project-signal-card"><div className="project-signal-icon"><Workflow size={16} /></div><p>Workflow reliability</p><strong>{projectLogs.length ? `${successRate}%` : '—'}</strong><span>{projectLogs.length ? `${failedRuns} failed runs` : 'Awaiting workflow data'}</span></article><article className="project-signal-card"><div className="project-signal-icon"><ShieldCheck size={16} /></div><p>Quality posture</p><strong>{score ? `${score}/100` : '—'}</strong><span>{score > 85 ? 'Healthy delivery base' : score ? 'Needs attention' : 'Awaiting signals'}</span></article></section>
        <section className="project-team-card"><div className="project-panel-heading"><div><p className="project-kicker"><UsersRound size={13} />PROJECT TEAM</p><h2>Associated members</h2><span>Only these members can access data from this repository.</span></div><span className="project-count">{project.team?.length || 0} members</span></div>{project.team?.length ? <div className="project-team-list">{project.team.map((member) => <article key={member.id}><span>{`${member.firstname[0] || ''}${member.lastname[0] || ''}`.toUpperCase()}</span><div><b>{member.firstname} {member.lastname}</b><small>{member.email}</small></div><em>{member.role}</em></article>)}</div> : <div className="project-inline-empty">No member is associated with this project yet. Assign members from Settings.</div>}</section>
        <section className="project-main-grid"><article className="project-panel project-pulse-panel"><div className="project-panel-heading"><div><p className="project-kicker"><Activity size={13} />SIGNAL RHYTHM</p><h2>Quality pulse</h2><span>Activity density across the last 30 days</span></div><div className="project-legend"><i />Engineering signals</div></div><PulseChart values={pulseValues} /><div className="project-pulse-footer"><span><strong>{projectReviews.length + projectLogs.length + projectTickets.length}</strong> total signals</span><span><strong>{formatDate([...projectReviews.map((item) => item.createdAt), ...projectLogs.map((item) => item.createdAt), ...projectTickets.map((item) => item.createdAt)].sort().at(-1))}</strong> latest activity</span></div></article><article className="project-panel project-risk-panel"><div className="project-panel-heading"><div><p className="project-kicker"><ShieldCheck size={13} />RISK POSTURE</p><h2>Where attention goes</h2></div></div><div className="risk-list"><div><span className="risk-bar"><i style={{ width: `${Math.min(100, criticalTickets.length * 26)}%` }} /></span><p><b>Critical findings</b><small>{criticalTickets.length ? `${criticalTickets.length} unresolved` : 'Clear'}</small></p><strong>{criticalTickets.length}</strong></div><div><span className="risk-bar"><i className="amber" style={{ width: `${Math.min(100, openTickets.filter((ticket) => ticket.severity === 'MEDIUM').length * 18)}%` }} /></span><p><b>Review debt</b><small>{openTickets.filter((ticket) => ticket.severity === 'MEDIUM').length ? 'Needs triage' : 'Under control'}</small></p><strong>{openTickets.filter((ticket) => ticket.severity === 'MEDIUM').length}</strong></div><div><span className="risk-bar"><i className="blue" style={{ width: `${Math.min(100, failedRuns * 22)}%` }} /></span><p><b>Automation drift</b><small>{failedRuns ? 'Investigate runs' : 'Stable'}</small></p><strong>{failedRuns}</strong></div></div><div className="risk-summary"><Sparkles size={15} /><span>{score > 85 ? 'The project has a healthy quality baseline.' : score ? 'A few signals need an owner before release.' : 'The posture will appear after the first event.'}</span></div></article></section>
        <section className="project-bottom-grid"><article className="project-panel project-activity-panel"><div className="project-panel-heading"><div><p className="project-kicker"><Clock3 size={13} />PROJECT TRACE</p><h2>Recent activity</h2></div><span className="project-count">{timeline.length} latest</span></div>{timeline.length ? <div className="project-timeline">{timeline.map((item, index) => { const Icon = item.icon; return <div key={`${item.title}-${item.date}-${index}`}><span className={`timeline-icon ${item.tone}`}><Icon size={14} /></span><span><b>{item.title}</b><small>{item.detail}</small></span><time>{formatShortDate(item.date)}</time></div>; })}</div> : <div className="project-inline-empty">No project activity has been recorded yet.</div>}</article><article className="project-panel project-delivery-panel"><div className="project-panel-heading"><div><p className="project-kicker"><BarChart3 size={13} />DELIVERY MIX</p><h2>Signal composition</h2></div></div><div className="delivery-stack"><span style={{ width: `${totalSignals ? projectReviews.length / totalSignals * 100 : 0}%` }} className="delivery-reviews" /><span style={{ width: `${totalSignals ? projectLogs.length / totalSignals * 100 : 0}%` }} className="delivery-workflows" /><span style={{ width: `${totalSignals ? projectTickets.length / totalSignals * 100 : 0}%` }} className="delivery-tickets" /></div><div className="delivery-legend"><span><i className="delivery-reviews" />Reviews <b>{projectReviews.length}</b></span><span><i className="delivery-workflows" />Workflows <b>{projectLogs.length}</b></span><span><i className="delivery-tickets" />Tickets <b>{projectTickets.length}</b></span></div><div className="delivery-callout"><Check size={14} /><span>{projectLogs.length ? `${successRate}% of workflow runs completed successfully.` : 'Workflow reliability will calculate after the first run.'}</span></div></article></section>
      </>}
    </main>
  </div>;
}
