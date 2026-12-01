'use client';

import { Bell, GitBranch, LogOut, RefreshCw, Search, UserRound } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../lib/api';
import { useEffect, useState } from 'react';

interface AppUtilitiesProps { onRefresh?: () => void; refreshing?: boolean; showSearch?: boolean; onSearch?: () => void }
interface StoredUser { firstname?: string; lastname?: string; email?: string; role?: string }

export default function AppUtilities({ onRefresh, refreshing = false, showSearch = false, onSearch }: AppUtilitiesProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [user, setUser] = useState<StoredUser>({});
  const [projects, setProjects] = useState<Array<{ id: number; name: string; repository: string }>>([]);
  const [selectedProject, setSelectedProject] = useState('ALL');
  useEffect(() => {
    const saved = window.localStorage.getItem('quality_user');
    if (!saved) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUser(JSON.parse(saved));
    } catch { window.localStorage.removeItem('quality_user'); }
  }, []);
  useEffect(() => {
    const token = window.localStorage.getItem('quality_access_token');
    if (!token) return;
    axios.get(`${API_BASE_URL}/projects`, { headers: { Authorization: `Bearer ${token}` } }).then((response) => {
      setProjects(response.data);
      setSelectedProject(window.localStorage.getItem('quality_selected_project') || 'ALL');
    }).catch(() => undefined);
    const sync = () => setSelectedProject(window.localStorage.getItem('quality_selected_project') || 'ALL');
    window.addEventListener('quality-project-change', sync);
    return () => window.removeEventListener('quality-project-change', sync);
  }, []);
  const changeProject = (value: string) => {
    setSelectedProject(value);
    if (value === 'ALL') window.localStorage.removeItem('quality_selected_project');
    else window.localStorage.setItem('quality_selected_project', value);
    window.dispatchEvent(new Event('quality-project-change'));
  };
  const logout = () => {
    window.localStorage.removeItem('quality_access_token');
    window.localStorage.removeItem('quality_user');
    window.location.assign('/landing');
  };
  const displayName = [user.firstname, user.lastname].filter(Boolean).join(' ') || user.email || 'Workspace user';
  return <div className="app-utilities">
    {projects.length > 0 && <label className="app-project-selector" title="Current repository"><GitBranch size={14} /><select value={selectedProject} onChange={(event) => changeProject(event.target.value)} aria-label="Current repository"><option value="ALL">All repositories</option>{projects.map((project) => <option key={project.id} value={String(project.id)}>{project.name}</option>)}</select></label>}
    {showSearch && <button className="app-utility-button" onClick={onSearch} disabled={!onSearch} aria-label="Search workspace" title="Search workspace"><Search size={15} /></button>}
    <button className="app-utility-button" onClick={onRefresh} disabled={!onRefresh || refreshing} aria-label="Refresh data" title="Refresh data"><RefreshCw size={15} className={refreshing ? 'spin' : ''} /></button>
    <button className="app-utility-button app-notification-button" aria-label="Notifications" title="Notifications"><Bell size={15} /><i /></button>
    <div className="app-profile-wrap"><button className="app-avatar" onClick={() => setProfileOpen((open) => !open)} aria-label="Open user profile" aria-expanded={profileOpen} title="User profile"><UserRound size={15} /></button>{profileOpen && <div className="app-profile-menu"><p>{displayName}</p><small>{user.role || 'Member'}</small><button onClick={logout}><LogOut size={13} />Log out</button></div>}</div>
  </div>;
}
