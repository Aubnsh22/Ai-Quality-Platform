'use client';

import Link from 'next/link';
import { Activity, BookOpen, GitBranch, GitPullRequest, LayoutDashboard, Settings, TicketCheck, Workflow } from 'lucide-react';

type SidebarProps = { active?: 'dashboard' | 'tickets' | 'logs' | 'projects' | 'settings'; className?: string };

export default function AppSidebar({ active, className = '' }: SidebarProps) {
  const navClass = (item: SidebarProps['active']) => `vision-nav ${active === item ? 'vision-nav-active' : ''}`;
  return <aside className={`vision-sidebar app-sidebar quality-sidebar hidden lg:flex ${className}`}>
    <div className="flex items-center gap-2.5 px-2"><span className="brand-orb"><Activity className="h-4 w-4" /></span><div><p className="text-[11px] font-bold tracking-[.08em] text-white">QUALITY</p><p className="text-[8px] uppercase tracking-[.15em] text-[#7185b9]">Command</p></div></div>
    <nav className="mt-8 space-y-1">
      <Link href="/" className={navClass('dashboard')}><span className="vision-nav-icon"><LayoutDashboard className="h-4 w-4" /></span><span>Dashboard</span></Link>
      <Link href="/#quality-signals" className="vision-nav"><span className="vision-nav-icon"><GitPullRequest className="h-4 w-4" /></span><span>Reviews</span></Link>
      <Link href="/logs" className={navClass('logs')}><span className="vision-nav-icon"><Workflow className="h-4 w-4" /></span><span>Workflows</span></Link>
      <Link href="/tickets" className={navClass('tickets')}><span className="vision-nav-icon"><TicketCheck className="h-4 w-4" /></span><span>Tickets</span></Link>
      <p className="px-3 pb-1 pt-5 text-[8px] font-semibold uppercase tracking-[.15em] text-[#51669d]">Workspace</p>
      <Link href="/projects" className={navClass('projects')}><span className="vision-nav-icon"><GitBranch className="h-4 w-4" /></span><span>Repositories</span></Link>
      <Link href="/settings" className={navClass('settings')}><span className="vision-nav-icon"><Settings className="h-4 w-4" /></span><span>Settings</span></Link>
    </nav>
    <div className="mt-auto"><div className="help-card"><span className="grid h-7 w-7 place-items-center rounded-lg bg-white/10"><BookOpen className="h-3.5 w-3.5" /></span><p className="mt-3 text-[10px] font-semibold text-white">Need help?</p><p className="mt-1 text-[9px] leading-4 text-[#a3b6e8]">Explore quality signal documentation.</p><Link href="/landing#workflow" className="mt-3 inline-block text-[8px] font-bold text-[#8ac5ff]">DOCUMENTATION</Link></div></div>
  </aside>;
}
