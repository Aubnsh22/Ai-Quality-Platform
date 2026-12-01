'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import AppSidebar from '../../components/AppSidebar';
import AppUtilities from '../../components/AppUtilities';
import {
  ArrowDownToLine, Braces, ChevronRight, CircleAlert, FileText,
  FolderKanban, GitBranch, GitPullRequest, ListFilter, LoaderCircle,
  RefreshCw, Search, Sparkles, TerminalSquare, UserRound,
  Workflow, X,
} from 'lucide-react';

import { API_BASE_URL } from '../../lib/api';

interface Project { id: number; name: string; repository: string }
interface GithubEvent { id: number; eventType: string; action?: string | null; branch?: string | null; author?: string | null; commitSha?: string | null; prNumber?: number | null }
interface AiAnalysis { id: number; response: string; createdAt: string }
interface WorkflowLog {
  id: number;
  projectId: number;
  workflowName?: string | null;
  status: string;
  source: string;
  log: string;
  createdAt: string;
  project: Project;
  githubEvent?: GithubEvent | null;
  aiAnalyses: AiAnalysis[];
}

const statusTone = (status: string) => status === 'SUCCESS' || status === 'COMPLETED' ? 'success' : status === 'FAILURE' || status === 'FAILED' ? 'failed' : status === 'IN_PROGRESS' ? 'progress' : 'neutral';
const statusLabel = (status: string) => status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
const eventIcon = (type?: string) => type === 'pull_request' ? GitPullRequest : type === 'workflow_run' ? Workflow : GitBranch;
const formatDate = (value: string) => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));

function LogMetric({ label, value, tone }: { label: string; value: number; tone: 'lime' | 'rose' | 'white' | 'muted' }) {
  return <article className="log-metric"><span>{label}</span><strong>{value.toLocaleString()}</strong><i className={tone} /></article>;
}

export default function LogsPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [logs, setLogs] = useState<WorkflowLog[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selected, setSelected] = useState<WorkflowLog | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [eventType, setEventType] = useState('ALL');
  const [projectId, setProjectId] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const savedToken = window.localStorage.getItem('quality_access_token');
    if (!savedToken) { router.replace('/'); return; }
    // Authentication state is initialized from the browser-only local store.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(savedToken);
    setProjectId(window.localStorage.getItem('quality_selected_project') || 'ALL');
    const syncProject = () => setProjectId(window.localStorage.getItem('quality_selected_project') || 'ALL');
    window.addEventListener('quality-project-change', syncProject);
    return () => window.removeEventListener('quality-project-change', syncProject);
  }, [router]);

  useEffect(() => {
    if (!token) return;
    let mounted = true;
    const headers = { Authorization: `Bearer ${token}` };
    const load = async () => {
      setError('');
      try {
        const [logsResponse, projectsResponse] = await Promise.all([
          axios.get<WorkflowLog[]>(`${API_BASE_URL}/logs`, { headers, params: { ...(status !== 'ALL' ? { status } : {}), ...(eventType !== 'ALL' ? { eventType } : {}), ...(projectId !== 'ALL' ? { projectId } : {}) } }),
          axios.get<Project[]>(`${API_BASE_URL}/projects`, { headers }),
        ]);
        if (!mounted) return;
        setLogs(logsResponse.data);
        setProjects(projectsResponse.data);
      } catch (loadError) {
        if (!mounted) return;
        if (axios.isAxiosError(loadError) && loadError.response?.status === 401) {
          window.localStorage.removeItem('quality_access_token');
          router.replace('/');
          return;
        }
        setError('Logs could not be loaded. Confirm that the backend is running and that your account has project access.');
      } finally {
        if (mounted) { setLoading(false); setRefreshing(false); }
      }
    };
    void load();
    return () => { mounted = false; };
  }, [token, status, eventType, projectId, refreshKey, router]);

  const visibleLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return logs;
    return logs.filter((log) => [log.workflowName, log.status, log.source, log.project?.name, log.githubEvent?.eventType, log.githubEvent?.branch, log.githubEvent?.author, log.log].filter(Boolean).join(' ').toLowerCase().includes(query));
  }, [logs, search]);

  const metrics = useMemo(() => ({
    total: logs.length,
    failed: logs.filter((log) => ['FAILURE', 'FAILED'].includes(log.status)).length,
    analysed: logs.filter((log) => log.aiAnalyses.length > 0).length,
    today: logs.filter((log) => new Date().getTime() - new Date(log.createdAt).getTime() < 86400000).length,
  }), [logs]);

  const refresh = () => { setRefreshing(true); setRefreshKey((key) => key + 1); };

  const download = async (log: WorkflowLog) => {
    if (!token) return;
    setDownloading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/logs/${log.id}/download`, { headers: { Authorization: `Bearer ${token}` }, responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `workflow-log-${log.id}.txt`;
      link.click();
      URL.revokeObjectURL(url);
    } catch { setError('The selected log could not be downloaded.'); }
    finally { setDownloading(false); }
  };

  if (!token) return <main className="logs-boot" aria-label="Loading logs" />;

  return <div className="logs-shell">
      <AppSidebar active="logs" />
    <main className="logs-main"><header className="logs-topbar"><div><p>QUALITY OPERATIONS</p><h1>Workflow logs</h1></div><AppUtilities onRefresh={refresh} refreshing={refreshing} /></header>
      <section className="logs-intro"><div><p className="logs-eyebrow"><Braces size={13} />OBSERVABILITY LAYER</p><h2>See the path from GitHub event to engineering action.</h2><p>Inspect workflow outcomes, source payloads, and AI analyses in one focused execution trail.</p></div><button className="logs-refresh" onClick={refresh}><RefreshCw size={15} className={refreshing ? 'spin' : ''} />Refresh logs</button></section>
      <section className="log-metrics-grid"><LogMetric label="Recorded runs" value={metrics.total} tone="lime" /><LogMetric label="Failed runs" value={metrics.failed} tone="rose" /><LogMetric label="AI analyses" value={metrics.analysed} tone="white" /><LogMetric label="Last 24 hours" value={metrics.today} tone="muted" /></section>
      <section className="logs-workspace"><div className="logs-toolbar"><div className="logs-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search workflow, branch, author, log…" /></div><div className="logs-filters"><ListFilter size={15} /><select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by workflow status"><option value="ALL">All statuses</option><option value="SUCCESS">Success</option><option value="FAILURE">Failed</option><option value="IN_PROGRESS">In progress</option><option value="COMPLETED">Completed</option></select><select value={eventType} onChange={(event) => setEventType(event.target.value)} aria-label="Filter by GitHub event"><option value="ALL">All events</option><option value="workflow_run">Workflow run</option><option value="pull_request">Pull request</option><option value="push">Push</option></select><select value={projectId} onChange={(event) => setProjectId(event.target.value)} aria-label="Filter by project"><option value="ALL">All projects</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></div></div>{error && <div className="logs-error"><CircleAlert size={16} />{error}<button onClick={refresh}>Retry</button></div>}<div className="logs-table-shell"><div className="logs-table-head"><span>Execution</span><span>Project</span><span>Event</span><span>Status</span><span>Recorded</span><span /></div>{loading ? <div className="logs-loading">{Array.from({ length: 5 }).map((_, index) => <i key={index} />)}</div> : visibleLogs.length ? <div className="logs-list">{visibleLogs.map((log) => { const EventIcon = eventIcon(log.githubEvent?.eventType); return <button className="logs-row" key={log.id} onClick={() => setSelected(log)}><span className="log-title"><i className={statusTone(log.status)}><EventIcon size={15} /></i><span><b>{log.workflowName || 'GitHub event received'}</b><small>{log.source.replaceAll('_', ' ')} · log #{log.id}</small></span></span><span className="log-project"><b>{log.project?.name ?? 'Unknown project'}</b><small>{log.githubEvent?.branch || log.githubEvent?.author || 'No branch context'}</small></span><span className="log-event"><GitBranch size={13} />{log.githubEvent?.eventType?.replace('_', ' ') || 'system'}</span><span className={`log-status ${statusTone(log.status)}`}>{statusLabel(log.status)}</span><time>{formatDate(log.createdAt)}</time><ChevronRight size={16} className="logs-chevron" /></button>; })}</div> : <div className="logs-empty"><span><TerminalSquare size={22} /></span><h3>{logs.length ? 'No workflow logs match these filters' : 'No workflow logs have been recorded yet'}</h3><p>{logs.length ? 'Clear a filter or try another search term.' : 'When GitHub sends a workflow or pull-request event, its trace will appear here automatically.'}</p>{logs.length ? <button onClick={() => { setSearch(''); setStatus('ALL'); setEventType('ALL'); setProjectId('ALL'); }}>Clear filters</button> : null}</div>}</div></section>
    </main>
    {selected && <div className="log-drawer-backdrop" onMouseDown={() => setSelected(null)}><aside className="log-drawer" onMouseDown={(event) => event.stopPropagation()}><div className="log-drawer-top"><div><p>EXECUTION TRACE · #{selected.id}</p><h2>{selected.workflowName || 'GitHub event received'}</h2></div><button className="log-icon-button" onClick={() => setSelected(null)} aria-label="Close log details"><X size={18} /></button></div><div className="log-drawer-meta"><span><FolderKanban size={14} />{selected.project?.name}</span><span><GitBranch size={14} />{selected.githubEvent?.branch || 'No branch recorded'}</span><span><UserRound size={14} />{selected.githubEvent?.author || 'Unknown author'}</span></div><div className="log-drawer-status"><span className={`log-status ${statusTone(selected.status)}`}>{statusLabel(selected.status)}</span><span>{selected.source.replaceAll('_', ' ')}</span>{selected.githubEvent?.prNumber ? <span>PR #{selected.githubEvent.prNumber}</span> : null}</div><section><div className="log-section-title"><h3>Captured log</h3><button onClick={() => void download(selected)} disabled={downloading}>{downloading ? <LoaderCircle size={14} className="spin" /> : <ArrowDownToLine size={14} />}Download</button></div><pre>{selected.log}</pre></section>{selected.aiAnalyses?.length ? <section><div className="log-section-title"><h3>AI analysis</h3><Sparkles size={14} /></div><pre className="log-ai-response">{selected.aiAnalyses[0].response}</pre></section> : <section className="log-no-analysis"><FileText size={16} /><span>No AI analysis is attached to this workflow record.</span></section>}</aside></div>}
  </div>;
}
