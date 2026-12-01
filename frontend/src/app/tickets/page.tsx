'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowUpRight, ChevronRight, CircleAlert, Clock3, FolderKanban,
  ListFilter, LoaderCircle, RefreshCw, Search, TicketCheck, X,
} from 'lucide-react';
import AppSidebar from '../../components/AppSidebar';
import AppUtilities from '../../components/AppUtilities';

import { API_BASE_URL } from '../../lib/api';

type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
type TicketSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

interface TicketHistory {
  id: number;
  action: string;
  changedBy: string;
  createdAt: string;
}

interface Ticket {
  id: number;
  projectId: number;
  title: string;
  summary: string;
  description: string;
  severity: TicketSeverity;
  category: string;
  rootCause?: string | null;
  solution?: string | null;
  status: TicketStatus;
  assignedTo?: string | null;
  priority?: string | null;
  files?: string | null;
  commitSha?: string | null;
  branch?: string | null;
  author?: string | null;
  githubUrl?: string | null;
  updatedAt?: string;
  createdAt: string;
  project: { id: number; name: string; repository: string };
  history: TicketHistory[];
}

interface Project { id: number; name: string; repository: string }

const statusLabels: Record<TicketStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

function TicketBadge({ type, value }: { type: 'status' | 'severity'; value: string }) {
  return <span className={`ticket-badge ticket-badge-${type}-${value.toLowerCase().replace('_', '-')}`}>{type === 'status' ? statusLabels[value as TicketStatus] ?? value : value}</span>;
}

function Metric({ label, value, tone }: { label: string; value: number; tone: 'lime' | 'white' | 'amber' | 'muted' }) {
  return <article className="ticket-metric"><span>{label}</span><strong>{value.toLocaleString()}</strong><i className={`ticket-metric-dot ${tone}`} /></article>;
}

export default function TicketsPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [severity, setSeverity] = useState('ALL');
  const [projectId, setProjectId] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [assignee, setAssignee] = useState('');
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const savedToken = window.localStorage.getItem('quality_access_token');
    if (!savedToken) {
      router.replace('/');
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setIsAdmin(JSON.parse(window.localStorage.getItem('quality_user') || '{}').role === 'ADMIN'); } catch { setIsAdmin(false); }
    setToken(savedToken);
    setProjectId(window.localStorage.getItem('quality_selected_project') || 'ALL');
    const syncProject = () => setProjectId(window.localStorage.getItem('quality_selected_project') || 'ALL');
    window.addEventListener('quality-project-change', syncProject);
    return () => window.removeEventListener('quality-project-change', syncProject);
  }, [router]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const headers = { Authorization: `Bearer ${token}` };
    const load = async () => {
      setError('');
      try {
        const [ticketResponse, projectResponse] = await Promise.all([
          axios.get<Ticket[]>(`${API_BASE_URL}/tickets`, { headers, params: { ...(status !== 'ALL' ? { status } : {}), ...(severity !== 'ALL' ? { severity } : {}), ...(projectId !== 'ALL' ? { projectId } : {}) } }),
          axios.get<Project[]>(`${API_BASE_URL}/projects`, { headers }),
        ]);
        if (!active) return;
        setTickets(ticketResponse.data);
        setProjects(projectResponse.data);
      } catch (loadError) {
        if (!active) return;
        if (axios.isAxiosError(loadError) && loadError.response?.status === 401) {
          window.localStorage.removeItem('quality_access_token');
          router.replace('/');
          return;
        }
        setError('Tickets could not be loaded. Check that the backend is running and that your account has project access.');
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };
    void load();
    return () => { active = false; };
  }, [token, status, severity, projectId, refreshKey, router]);

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return tickets;
    return tickets.filter((ticket) => [ticket.title, ticket.summary, ticket.category, ticket.project?.name, ticket.assignedTo].filter(Boolean).join(' ').toLowerCase().includes(query));
  }, [tickets, search]);

  const counts = useMemo(() => ({
    open: tickets.filter((ticket) => ticket.status === 'OPEN').length,
    progress: tickets.filter((ticket) => ticket.status === 'IN_PROGRESS').length,
    resolved: tickets.filter((ticket) => ticket.status === 'RESOLVED').length,
    high: tickets.filter((ticket) => ['CRITICAL', 'HIGH'].includes(ticket.severity) && !['RESOLVED', 'CLOSED'].includes(ticket.status)).length,
  }), [tickets]);

  const refresh = () => {
    setRefreshing(true);
    setRefreshKey((key) => key + 1);
  };

  const openTicket = (ticket: Ticket) => { setSelected(ticket); setAssignee(ticket.assignedTo || ''); };
  const updateTicket = async (changes: { status?: TicketStatus; assignedTo?: string | null }) => {
    if (!selected || !token) return;
    setSaving(true);
    try {
      const response = await axios.patch<Ticket>(`${API_BASE_URL}/tickets/${selected.id}`, changes, { headers: { Authorization: `Bearer ${token}` } });
      setSelected((current) => current ? { ...current, ...response.data, history: current.history } : current);
      setRefreshKey((key) => key + 1);
    } catch {
      setError('The ticket status could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  if (!token) return <main className="tickets-boot" aria-label="Loading tickets" />;

  return <div className="tickets-shell">
      <AppSidebar active="tickets" />

    <main className="tickets-main">
      <header className="tickets-topbar"><div><p>QUALITY OPERATIONS</p><h1>Tickets</h1></div><AppUtilities onRefresh={refresh} refreshing={refreshing} /></header>

      <section className="tickets-intro"><div><p className="tickets-eyebrow"><Activity size={13} />TICKET INTELLIGENCE</p><h2>Move quality signals into clear engineering action.</h2><p>AI findings, workflow failures, and delivery risks—structured by project and ready for ownership.</p></div><button className="tickets-refresh" onClick={refresh}><RefreshCw size={15} className={refreshing ? 'spin' : ''} />Refresh workspace</button></section>

      <section className="ticket-metrics-grid"><Metric label="Open tickets" value={counts.open} tone="lime" /><Metric label="Needs attention" value={counts.high} tone="amber" /><Metric label="In progress" value={counts.progress} tone="white" /><Metric label="Resolved" value={counts.resolved} tone="muted" /></section>

      <section className="tickets-workspace">
        <div className="tickets-toolbar"><div className="tickets-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, project, owner…" /></div><div className="tickets-filters"><ListFilter size={15} /><select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status"><option value="ALL">All statuses</option>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><select value={severity} onChange={(event) => setSeverity(event.target.value)} aria-label="Filter by severity"><option value="ALL">All severities</option><option value="CRITICAL">Critical</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option></select><select value={projectId} onChange={(event) => setProjectId(event.target.value)} aria-label="Filter by project"><option value="ALL">All projects</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></div></div>

        {error && <div className="tickets-error"><CircleAlert size={16} />{error}<button onClick={refresh}>Retry</button></div>}

        <div className="tickets-table-shell">
          <div className="tickets-table-head"><span>Signal</span><span>Project</span><span>Severity</span><span>Status</span><span>Updated</span><span /></div>
          {loading ? <div className="tickets-loading">{Array.from({ length: 5 }).map((_, index) => <i key={index} />)}</div> : filteredTickets.length ? <div className="tickets-list">{filteredTickets.map((ticket) => <button className="tickets-row" key={ticket.id} onClick={() => openTicket(ticket)}><span className="ticket-title"><i className={`ticket-category ${ticket.severity.toLowerCase()}`}><TicketCheck size={15} /></i><span><b>{ticket.title}</b><small>{ticket.category} · #{ticket.id}</small></span></span><span className="ticket-project"><b>{ticket.project?.name ?? 'Unknown project'}</b><small>{ticket.assignedTo || 'Unassigned'}</small></span><TicketBadge type="severity" value={ticket.severity} /><TicketBadge type="status" value={ticket.status} /><time>{formatDate(ticket.updatedAt || ticket.createdAt)}</time><ChevronRight size={16} className="tickets-chevron" /></button>)}</div> : <div className="tickets-empty"><span><TicketCheck size={22} /></span><h3>{tickets.length ? 'No tickets match these filters' : 'No tickets have been created yet'}</h3><p>{tickets.length ? 'Clear a filter or try a different search.' : 'When AI analysis detects a quality issue, the backend will create a ticket here automatically.'}</p>{tickets.length ? <button onClick={() => { setSearch(''); setStatus('ALL'); setSeverity('ALL'); setProjectId('ALL'); }}>Clear filters</button> : null}</div>}
        </div>
      </section>
    </main>

    {selected && <div className="ticket-drawer-backdrop" onMouseDown={() => setSelected(null)}><aside className="ticket-drawer" onMouseDown={(event) => event.stopPropagation()}><div className="ticket-drawer-top"><div><p>QUALITY TICKET · #{selected.id}</p><h2>{selected.title}</h2></div><button className="ticket-icon-button" onClick={() => setSelected(null)} aria-label="Close ticket details"><X size={18} /></button></div><div className="ticket-drawer-badges"><TicketBadge type="severity" value={selected.severity} /><TicketBadge type="status" value={selected.status} /><span>{selected.category}</span>{selected.priority && <span>Priority {selected.priority}</span>}</div><div className="ticket-drawer-meta"><span><FolderKanban size={14} />{selected.project?.name ?? 'Unknown project'}</span><span><Clock3 size={14} />Created {formatDate(selected.createdAt)}</span>{selected.branch && <span>Branch {selected.branch}</span>}{selected.commitSha && <span>Commit {selected.commitSha.slice(0, 8)}</span>}</div><section><h3>Summary</h3><p>{selected.summary}</p></section><section><h3>Description</h3><p>{selected.description}</p></section>{selected.rootCause && <section><h3>Likely root cause</h3><p>{selected.rootCause}</p></section>}{selected.solution && <section><h3>Suggested resolution</h3><p>{selected.solution}</p></section>}{selected.files && <section><h3>Affected files</h3><pre className="ticket-files">{selected.files}</pre></section>}<section><div className="ticket-section-title"><h3>Status</h3>{saving && <LoaderCircle className="spin" size={14} />}</div><select className="ticket-status-select" value={selected.status} disabled={saving} onChange={(event) => void updateTicket({ status: event.target.value as TicketStatus })}>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></section>{isAdmin && <section><h3>Assignee</h3><div className="ticket-assignee-control"><input value={assignee} onChange={(event) => setAssignee(event.target.value)} placeholder="GitHub handle or email" /><button disabled={saving || assignee === (selected.assignedTo || '')} onClick={() => void updateTicket({ assignedTo: assignee.trim() || null })}>Assign</button></div></section>}<section><h3>Activity</h3>{selected.history?.length ? <ol className="ticket-history">{selected.history.map((item) => <li key={item.id}><i /><span><b>{item.action}</b><small>{item.changedBy} · {formatDate(item.createdAt)}</small></span></li>)}</ol> : <p className="ticket-empty-history">No ticket updates have been recorded.</p>}</section><a className="ticket-project-link" href={selected.githubUrl || `https://github.com/${selected.project?.repository ?? ''}`} target="_blank" rel="noreferrer">Open GitHub context <ArrowUpRight size={15} /></a></aside></div>}
  </div>;
}
