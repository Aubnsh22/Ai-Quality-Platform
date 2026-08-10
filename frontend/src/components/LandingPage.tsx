'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import {
  ArrowRight, Check, ChevronDown, CircleCheck, Code2, FileCode2, GitBranch,
  Menu, ShieldCheck, Sparkles, TicketCheck, X, Zap,
} from 'lucide-react';

const navItems = [
  { label: 'Workflow', href: '#workflow' },
  { label: 'Capabilities', href: '#capabilities' },
  { label: 'Why Quality Command', href: '#why' },
];

function Brand() {
  return <Link href="/landing" className="landing-brand" aria-label="Quality Command home">
    <span className="landing-brand-mark"><span /><span /></span>
    <span>Quality Command</span>
  </Link>;
}

function ProductPreview() {
  return <div className="product-preview" aria-label="Quality Command product preview">
    <div className="preview-chrome">
      <div className="preview-dots"><i /><i /><i /></div>
      <div className="preview-path"><GitBranch /> acme / platform-api <span>/</span> pull-request-428</div>
      <div className="preview-live"><i /> Analysis complete</div>
    </div>
    <div className="preview-body">
      <aside className="preview-rail">
        <span className="preview-rail-logo">Q</span>
        <span className="preview-rail-active"><Code2 /></span>
        <span><GitBranch /></span>
        <span><TicketCheck /></span>
      </aside>
      <section className="preview-code">
        <header><div><p>Pull request</p><h3>feat: add retry policy</h3></div><span className="preview-pr">#428</span></header>
        <div className="preview-tabs"><button className="is-active">Changes <b>3</b></button><button>Checks</button><button>Activity</button></div>
        <div className="code-pane" aria-hidden="true">
          <p><em>18</em><code><i>export async function</i> requestWithRetry(</code></p>
          <p><em>19</em><code>  request: RequestConfig,</code></p>
          <p className="code-added"><em>20</em><code><b>+</b> options: RetryOptions = defaultRetryOptions</code></p>
          <p><em>21</em><code>) {'{'}</code></p>
          <p><em>22</em><code>  <i>return</i> executeRequest(request, options);</code></p>
          <p><em>23</em><code>{'}'}</code></p>
          <p><em>24</em><code>&nbsp;</code></p>
          <p><em>25</em><code><i>const</i> defaultRetryOptions = {'{'}</code></p>
          <p className="code-added"><em>26</em><code><b>+</b> attempts: 3, backoff: <span>&quot;exponential&quot;</span></code></p>
          <p><em>27</em><code>{'}'};</code></p>
        </div>
      </section>
      <aside className="preview-signals">
        <header><div><Sparkles /><span>AI review</span></div><span className="signal-complete"><Check /> Complete</span></header>
        <article className="review-finding">
          <div className="finding-title"><span className="finding-dot" /> <strong>Potential timeout gap</strong></div>
          <p>Retries can outlive the request timeout. Consider passing the abort signal through each attempt.</p>
          <div><button>Open in diff <ArrowRight /></button><span>line 20</span></div>
        </article>
        <div className="preview-gates">
          <p>Quality gates</p>
          <div><span><CircleCheck /> AI review</span><b>Passed</b></div>
          <div><span><CircleCheck /> Jest TNR</span><b>Generated</b></div>
          <div><span><CircleCheck /> Workflow</span><b>Passed</b></div>
        </div>
        <button className="preview-ticket"><TicketCheck /> Create quality ticket <ArrowRight /></button>
      </aside>
    </div>
    <div className="preview-footer"><span><GitBranch /> GitHub event received</span><span><Zap /> Review ready in context</span><span><ShieldCheck /> Release signal updated</span></div>
  </div>;
}

function Workflow() {
  const steps = [
    { id: '01', icon: GitBranch, title: 'A pull request opens', description: 'Quality Command receives the GitHub event and scopes the changes that matter.' },
    { id: '02', icon: Sparkles, title: 'AI reads the diff', description: 'Actionable findings are written where engineers work, with context—not noise.' },
    { id: '03', icon: FileCode2, title: 'Tests protect the change', description: 'Non-regression Jest tests are generated around the new behavior and edge cases.' },
    { id: '04', icon: ShieldCheck, title: 'The team ships informed', description: 'Workflows, tickets, and repository health stay connected to the review.' },
  ];
  return <section id="workflow" className="landing-section landing-workflow landing-reveal" data-reveal>
    <div className="landing-section-heading"><p className="landing-eyebrow">One focused loop</p><h2>From pull request to <em>release confidence.</em></h2><p>Keep review, verification, and follow-up in one quality workflow—without asking engineers to leave GitHub behind.</p></div>
    <div className="workflow-steps">{steps.map(({ id, icon: Icon, title, description }) => <article key={id} className="workflow-step"><span className="workflow-number">{id}</span><span className="workflow-icon"><Icon /></span><h3>{title}</h3><p>{description}</p></article>)}</div>
  </section>;
}

function Capabilities() {
  return <section id="capabilities" className="landing-section landing-capabilities landing-reveal" data-reveal>
    <div className="landing-section-heading"><p className="landing-eyebrow">Built for the real work</p><h2>Quality signals that <em>stay useful.</em></h2><p>Every surface is designed to reduce the distance between a change, its risk, and the next best action.</p></div>
    <div className="capability-grid">
      <article className="capability-review"><div className="capability-copy"><span><Sparkles /></span><p className="landing-card-label">AI code review</p><h3>Review the code, not another report.</h3><p>Findings are tied to the relevant pull-request change, with severity and the context needed to act.</p></div><div className="review-thread"><div><span className="thread-avatar">QC</span><p><b>Quality Command</b><small>Review comment · 2 min ago</small></p></div><blockquote>“Pass the abort signal through the retry loop so cancelled requests do not continue in the background.”</blockquote><button>View suggestion <ArrowRight /></button></div></article>
      <article className="capability-tests"><div className="capability-copy"><span><FileCode2 /></span><p className="landing-card-label">Jest non-regression tests</p><h3>Turn changed behavior into coverage.</h3><p>Generate focused non-regression cases, then keep their result beside the pull request.</p></div><div className="test-run"><header><span><FileCode2 /></span><div><b>retry-policy.tnr.spec.ts</b><small>Generated test suite</small></div><i>Ready</i></header><div className="test-run-row"><CircleCheck /><span>Stops retry after cancellation</span><small>New assertion</small></div><div className="test-run-row"><CircleCheck /><span>Respects request timeout</span><small>New assertion</small></div></div></article>
      <article className="capability-visibility"><div className="capability-copy"><span><TicketCheck /></span><p className="landing-card-label">Quality operations</p><h3>Let the important things surface.</h3><p>Keep failed checks, unresolved findings, and tickets in one focused queue.</p></div><div className="signal-list"><header><span>Quality queue</span><b>3 active</b></header><div><span className="signal-icon is-green"><CircleCheck /></span><p><b>Workflow clear</b><small>platform-api · PR #428</small></p><time>Now</time></div><div><span className="signal-icon is-amber"><TicketCheck /></span><p><b>Review follow-up</b><small>Retry cancellation · QAL-142</small></p><time>4m</time></div><div><span className="signal-icon is-muted"><GitBranch /></span><p><b>Repository up to date</b><small>dashboard-web</small></p><time>8m</time></div></div></article>
    </div>
  </section>;
}

function EditorialMoment() {
  return <section className="landing-editorial landing-reveal" data-reveal aria-label="Developer workspace illustration">
    <div className="editorial-cutout-wrap"><span className="cutout-orbit cutout-orbit-one" /><span className="cutout-orbit cutout-orbit-two" /><Image className="editorial-cutout" src="/quality-laptop-cutout.png" alt="Developer laptop with an abstract code review screen" width={1536} height={1024} sizes="(max-width: 820px) 90vw, 62vw" /><span className="cutout-status"><i /> Quality signal ready</span></div>
    <div className="editorial-copy"><p className="landing-eyebrow">Close to the work</p><h2>Quality should feel like part of the craft.</h2><p>Quality Command keeps the review signal near the diff, the test, and the follow-up—so the team can make decisions with confidence while the change is still fresh.</p><div className="editorial-note"><span><Sparkles /></span><p><strong>A focused signal, not another tab.</strong><small>Built to complement the engineering workflow you already have.</small></p></div></div>
  </section>;
}

function DetailedShowcase() {
  return <section id="why" className="landing-section landing-showcase landing-reveal" data-reveal><div className="showcase-copy"><p className="landing-eyebrow">Quality, with a memory</p><h2>The control room for what changed—and what still needs attention.</h2><p>See the signals that matter across repositories without turning your delivery process into another dashboard to manage.</p><ul><li><Check /> Review findings become trackable quality tickets</li><li><Check /> Workflow outcomes stay attached to the change</li><li><Check /> Repository health has context, not just a score</li></ul><Link href="/" className="landing-text-link">Open your workspace <ArrowRight /></Link></div><div className="showcase-frame"><div className="showcase-frame-head"><span>Quality command</span><div><i /><i /><i /></div></div><div className="showcase-frame-body"><aside><span className="showcase-q">Q</span><span className="is-selected"><GitBranch /></span><span><TicketCheck /></span><span><ShieldCheck /></span></aside><main><div className="showcase-title"><div><p>Repository health</p><h3>platform-api</h3></div><button>Last 30 days <ChevronDown /></button></div><div className="showcase-health"><div><p>Quality score</p><strong>92<span>/100</span></strong><small><i /> Stable across recent reviews</small></div><div><p>Open signals</p><strong>04</strong><small className="is-warning"><i /> 1 needs attention</small></div></div><div className="showcase-timeline"><p>Quality activity</p><div><span className="timeline-line" /><article><i className="is-lime"><Sparkles /></i><div><b>AI review completed</b><small>feat: add retry policy · PR #428</small></div><time>10:24</time></article><article><i><FileCode2 /></i><div><b>TNR test generated</b><small>retry-policy.tnr.spec.ts</small></div><time>10:25</time></article><article><i className="is-ticket"><TicketCheck /></i><div><b>Quality ticket created</b><small>QAL-142 · Review follow-up</small></div><time>10:26</time></article></div></div></main></div></div></section>;
}

export default function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMenu = () => setMobileOpen(false);
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    const landing = document.querySelector<HTMLElement>('.landing-page');
    const targetId = window.location.hash.replace('#', '');
    const target = targetId ? document.getElementById(targetId) : null;

    // Deep links must stay usable: motion may never leave the destination blank.
    target?.classList.add('is-revealed');
    landing?.classList.add('landing-motion-ready');

    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      }
    }), { threshold: 0.14 });

    sections.forEach((section) => observer.observe(section));

    return () => {
      observer.disconnect();
      landing?.classList.remove('landing-motion-ready');
    };
  }, []);
  return <main className="landing-page">
    <header className="landing-nav"><div className="landing-nav-inner"><Brand /><nav aria-label="Main navigation">{navItems.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}</nav><div className="landing-nav-actions"><Link href="/" className="landing-login">Sign in</Link><Link href="/" className="landing-button landing-button-small">Open workspace <ArrowRight /></Link></div><button className="landing-mobile-toggle" type="button" aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)}>{mobileOpen ? <X /> : <Menu />}</button></div>{mobileOpen && <div className="landing-mobile-menu">{navItems.map((item) => <a onClick={closeMenu} key={item.href} href={item.href}>{item.label}<ArrowRight /></a>)}<Link onClick={closeMenu} href="/" className="landing-button">Open workspace <ArrowRight /></Link></div>}</header>
    <section className="landing-hero"><div className="landing-hero-copy"><p className="landing-eyebrow landing-hero-eyebrow"><span /> AI software quality platform</p><h1>Every pull request deserves a <em>quality signal.</em></h1><p className="landing-hero-description">Quality Command turns GitHub pull requests into clear, actionable review signals—with AI reviews, Jest non-regression tests, workflows, and tickets in one focused workspace.</p><div className="landing-hero-actions"><Link href="/" className="landing-button">Open workspace <ArrowRight /></Link><a href="#workflow" className="landing-secondary-button">See how it works <span>↓</span></a></div><div className="landing-hero-proof"><span><CircleCheck /> Built around your GitHub workflow</span><span><CircleCheck /> Made for engineering teams</span></div></div><ProductPreview /></section>
    <Workflow />
    <EditorialMoment />
    <Capabilities />
    <DetailedShowcase />
    <section className="landing-cta landing-reveal" data-reveal><div><p className="landing-eyebrow">Make quality visible</p><h2>Ship with a clearer picture of the change.</h2><p>Bring AI review, test generation, quality tickets, and workflow signals into one place your team can trust.</p></div><Link href="/" className="landing-button landing-button-light">Open Quality Command <ArrowRight /></Link></section>
    <footer className="landing-footer"><Brand /><p>AI software quality for GitHub pull requests.</p><div><a href="#workflow">Workflow</a><a href="#capabilities">Capabilities</a><Link href="/">Workspace</Link></div></footer>
  </main>;
}
