"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Bug,
  ChevronRight,
  CircleAlert,
  FolderKanban,
  GitBranch,
  GitPullRequest,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  TestTube2,
  TicketCheck,
  Timer,
  Workflow,
} from "lucide-react";
import type { DashboardOverview, Review, Stats } from "../types";
import ReviewModal from "./ReviewModal";
import AppSidebar from "./AppSidebar";
import AppUtilities from "./AppUtilities";

interface Props {
  reviews: Review[];
  stats?: Stats;
  overview?: DashboardOverview;
  isLoading: boolean;
  isRefreshing: boolean;
  isError: boolean;
  onRefresh: () => void;
}

function smoothPath(points: number[][]) {
  if (!points.length) return "";
  return points.reduce((path, point, index, list) => {
    if (index === 0) return `M ${point[0]} ${point[1]}`;
    const previous = list[index - 1];
    const before = list[index - 2] ?? previous;
    const after = list[index + 1] ?? point;
    const cp1x = previous[0] + (point[0] - before[0]) / 6;
    const cp1y = previous[1] + (point[1] - before[1]) / 6;
    const cp2x = point[0] - (after[0] - previous[0]) / 6;
    const cp2y = point[1] - (after[1] - previous[1]) / 6;
    return `${path} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${point[0]} ${point[1]}`;
  }, "");
}

function Metric({
  icon: Icon,
  label,
  value,
  delta,
  tone = "blue",
  loading,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  delta?: string;
  tone?: "blue" | "mint" | "rose";
  loading: boolean;
}) {
  return (
    <article className="vision-metric">
      <div>
        <p className="vision-micro">{label}</p>
        {loading ? (
          <div className="mt-2 h-5 w-14 animate-pulse rounded bg-white/10" />
        ) : (
          <p className="mt-1 text-[15px] font-semibold tracking-[-0.035em] text-white">
            {value}
            {delta ? (
              <span
                className={
                  tone === "rose" ? "ml-1 text-rose-300" : "ml-1 text-[#4ce0b7]"
                }
              >
                {delta}
              </span>
            ) : null}
          </p>
        )}
      </div>
      <span className={`vision-metric-icon metric-${tone}`}>
        <Icon className="h-3.5 w-3.5" />
      </span>
    </article>
  );
}

function Gauge({
  value,
  label,
  color,
  score,
}: {
  value: string;
  label: string;
  color: "blue" | "mint";
  score: number;
}) {
  const circumference = 238.76;
  const visible = circumference * score;
  const activeColor = color === "blue" ? "#d4ff00" : "#f5f5f5";

  return (
    <div className="quality-gauge relative mx-auto mt-4 grid h-[145px] w-[170px] place-items-center">
      <svg
        viewBox="0 0 100 74"
        className="h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <circle
          cx="50"
          cy="50"
          r="38"
          fill="none"
          stroke="rgba(255,255,255,.08)"
          strokeWidth="4"
          strokeDasharray="119.38 119.38"
          strokeLinecap="round"
          transform="rotate(180 50 50)"
        />
        <circle
          cx="50"
          cy="50"
          r="38"
          fill="none"
          stroke={activeColor}
          strokeWidth="4"
          strokeDasharray={`${visible / 2} ${circumference - visible / 2}`}
          strokeLinecap="round"
          transform="rotate(180 50 50)"
        />
      </svg>
      <div className="absolute bottom-5 text-center">
        <p className="text-[28px] font-semibold tracking-[-0.07em] text-white">
          {value}
        </p>
        <p className="vision-micro mt-1">{label}</p>
      </div>
    </div>
  );
}

function HeroCard({
  critical,
  openTickets,
}: {
  critical: number;
  openTickets: number;
}) {
  const healthy = critical === 0;
  return (
    <section className="vision-card vision-hero">
      <div className="vision-hero-art" />
      <div className="relative z-10 flex h-full flex-col justify-between p-6">
        <div>
          <p className="text-[11px] text-[#a4b5e6]">Quality workspace</p>
          <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.05em] text-white">
            {healthy ? "Delivery is healthy." : "Attention is needed."}
          </h2>
          <p className="mt-2 max-w-[220px] text-xs leading-5 text-[#91a6dd]">
            {healthy
              ? `${openTickets} open ticket${openTickets === 1 ? "" : "s"} in the current workspace.`
              : `${critical} critical finding${critical === 1 ? "" : "s"} need an owner.`}
          </p>
        </div>
        <button
          onClick={() =>
            document
              .getElementById("quality-signals")
              ?.scrollIntoView({ behavior: "smooth", block: "start" })
          }
          className="vision-hero-cta"
        >
          Inspect signals <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
}

function QualityChart({ trend }: { trend: DashboardOverview["trend"] }) {
  const [active, setActive] = useState<number | null>(null);
  const normalize = (values: number[]) => {
    const max = Math.max(...values, 0);
    return max
      ? values.map((value) => Math.round((value / max) * 100))
      : values.map(() => 0);
  };
  const visibleTrend = trend.slice(-12);
  const quality = normalize(
    visibleTrend.map((item) => item.reviews + item.events),
  );
  const velocity = normalize(
    visibleTrend.map((item) => item.workflows + item.tickets),
  );
  const width = 700;
  const height = 230;
  const plotLeft = 34;
  const plotRight = 690;
  const baseline = 194;
  const makePoints = (series: number[]) =>
    series.map((value, index) => [
      plotLeft + (index / (series.length - 1)) * (plotRight - plotLeft),
      15 + (1 - value / 100) * 174,
    ]);
  const safeQuality = quality.length > 1 ? quality : [0, 0];
  const safeVelocity = velocity.length > 1 ? velocity : [0, 0];
  const qualityPoints = makePoints(safeQuality);
  const velocityPoints = makePoints(safeVelocity);
  const qualityPath = smoothPath(qualityPoints);
  const velocityPath = smoothPath(velocityPoints);
  const areaPath = `${qualityPath} L ${plotRight} ${baseline} L ${plotLeft} ${baseline} Z`;
  const labels =
    visibleTrend.length > 1
      ? visibleTrend.map((item) =>
          new Date(`${item.date}T00:00:00`).toLocaleDateString("en", {
            day: "2-digit",
            month: "short",
          }),
        )
      : ["No data", "Today"];

  return (
    <section className="vision-card chart-card">
      <div className="flex items-start justify-between">
        <div>
          <p className="vision-micro">Last 30 days</p>
          <h2 className="mt-1 text-sm font-semibold text-white">
            Engineering activity
          </h2>
          <p className="mt-1 text-[10px] text-[#7488bd]">
            Recorded review, event, workflow and ticket volume
          </p>
        </div>
        <div className="flex items-center gap-4 text-[9px] text-[#8195ca]">
          <span className="flex items-center gap-1.5">
            <i className="h-1.5 w-1.5 rounded-full bg-[#1677ff]" />
            Reviews + events
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-1.5 w-1.5 rounded-full bg-[#13d9ff]" />
            Workflows + tickets
          </span>
        </div>
      </div>
      <div className="relative mt-4 h-[230px]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="h-[204px] w-full overflow-visible"
          aria-label="Engineering activity over the last twelve days"
          onMouseLeave={() => setActive(null)}
        >
          <defs>
            <linearGradient id="wave-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#1488ff" stopOpacity=".9" />
              <stop offset=".42" stopColor="#075ce5" stopOpacity=".58" />
              <stop offset="1" stopColor="#032b8f" stopOpacity=".08" />
            </linearGradient>
            <linearGradient id="wave-line" x1="0" x2="1">
              <stop stopColor="#1dc8ff" />
              <stop offset=".48" stopColor="#1684ff" />
              <stop offset="1" stopColor="#6b5cff" />
            </linearGradient>
            <filter id="wave-glow" x="-20%" y="-30%" width="140%" height="160%">
              <feGaussianBlur stdDeviation="4" result="glow" />
              <feMerge>
                <feMergeNode in="glow" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {[0, 1, 2, 3, 4].map((row) => {
            const y = 15 + row * 44;
            return (
              <g key={row}>
                <line
                  x1={plotLeft}
                  x2={plotRight}
                  y1={y}
                  y2={y}
                  stroke="rgba(102,133,215,.11)"
                  strokeDasharray="2 5"
                />
                <text x="2" y={y + 3} fill="#425989" fontSize="8">
                  {100 - row * 25}
                </text>
              </g>
            );
          })}
          <path d={areaPath} fill="url(#wave-area)" />
          <path
            d={qualityPath}
            fill="none"
            stroke="url(#wave-line)"
            strokeWidth="2.7"
            strokeLinecap="round"
            filter="url(#wave-glow)"
          />
          <path
            d={velocityPath}
            fill="none"
            stroke="#17d6ff"
            strokeWidth="1.55"
            strokeOpacity=".9"
            strokeLinecap="round"
          />
          {qualityPoints.map(([x, y], index) => (
            <g key={index}>
              <circle
                cx={x}
                cy={y}
                r="13"
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                tabIndex={0}
                aria-label={`${labels[index]}: ${safeQuality[index]} percent relative activity`}
              />
              {active === index && (
                <circle
                  cx={x}
                  cy={y}
                  r="4"
                  fill="#07122e"
                  stroke="#9de8ff"
                  strokeWidth="2"
                />
              )}
            </g>
          ))}
        </svg>
        <div className="ml-[4.8%] flex justify-between text-[9px] text-[#566da8]">
          {labels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        {active !== null && (
          <div
            style={{
              left: `${8 + active * (84 / Math.max(labels.length - 1, 1))}%`,
            }}
            className="pointer-events-none absolute top-2 -translate-x-1/2 rounded-lg border border-white/10 bg-[#050d26]/95 px-2.5 py-1.5 shadow-xl backdrop-blur-xl"
          >
            <p className="text-[9px] text-[#7187bb]">{labels[active]}</p>
            <p className="text-xs font-semibold text-white">
              {safeQuality[active]}% relative activity
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function AutomationCard({ overview }: { overview?: DashboardOverview }) {
  const [active, setActive] = useState(4);
  const recent = overview?.trend.slice(-9) ?? [];
  const volumes = recent.map(
    (item) => item.reviews + item.workflows + item.tickets + item.events,
  );
  const maxVolume = Math.max(...volumes, 1);
  const workflowBars = volumes.length
    ? volumes.map((value) => Math.max(8, Math.round((value / maxVolume) * 100)))
    : Array(9).fill(8);
  const metrics = overview?.metrics;
  const stats = [
    {
      icon: GitPullRequest,
      label: "Reviews",
      value: metrics?.reviews ?? "No data yet",
      progress: metrics?.reviewPassRate ?? 0,
    },
    {
      icon: Workflow,
      label: "Workflows",
      value: metrics?.workflows ?? "No data yet",
      progress: metrics?.workflowSuccessRate ?? 0,
    },
    {
      icon: TestTube2,
      label: "Tests passed",
      value: metrics?.tnrPassed ?? "No data yet",
      progress: metrics?.tnrSuccessRate ?? 0,
    },
    {
      icon: TicketCheck,
      label: "Tickets",
      value: metrics?.tickets ?? "No data yet",
      progress: metrics?.tickets
        ? Math.max(
            5,
            100 - Math.round((metrics.openTickets / metrics.tickets) * 100),
          )
        : 0,
    },
  ];
  return (
    <section className="vision-card automation-card">
      <div className="automation-chart">
        <div className="automation-y-axis">
          {[100, 80, 60, 40, 20, 0].map((tick) => (
            <span key={tick}>{tick}%</span>
          ))}
        </div>
        <div className="automation-bars">
          {workflowBars.map((value, index) => (
            <button
              key={index}
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(-1)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(-1)}
              aria-label={`Automation volume ${value}`}
            >
              <span
                style={{ height: `${value}%` }}
                className={active === index ? "automation-bar-active" : ""}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="automation-caption">
        <h2>Automation activity</h2>
        <p>
          {volumes.some(Boolean)
            ? "Normalized daily activity"
            : "No automation data yet"}
        </p>
      </div>
      <div className="automation-stats">
        {stats.map(({ icon: Icon, label, value, progress }) => (
          <div className="automation-stat" key={label}>
            <div className="automation-stat-label">
              <span>
                <Icon />
              </span>
              <small>{label}</small>
            </div>
            <strong>{value}</strong>
            <i>
              <b style={{ width: `${progress}%` }} />
            </i>
          </div>
        ))}
      </div>
    </section>
  );
}

function RepositoryTable({
  repositories,
}: {
  repositories: DashboardOverview["repositoryHealth"];
}) {
  const statusTone = (status: string | null) =>
    !status
      ? "text-[#7187bb]"
      : ["SUCCESS", "COMPLETED"].includes(status)
        ? "text-[#4ce0b7]"
        : "text-amber-200";
  const statusLabel = (status: string | null) =>
    status ? status.toLowerCase().replaceAll("_", " ") : "No data yet";
  return (
    <section className="vision-card overflow-hidden">
      <div className="flex items-start justify-between border-b border-white/[0.07] px-5 py-4">
        <div>
          <p className="vision-micro">Projects</p>
          <h2 className="mt-1 text-sm font-semibold text-white">
            Repository health
          </h2>
          <p className="mt-1 text-[10px] text-[#7187bb]">
            <span className="text-[#4ce0b7]">Tracked</span> {repositories.length}{" "}
            {repositories.length === 1 ? "repository" : "repositories"}{" "}
            in workspace
          </p>
        </div>
        <Link
          href="/projects"
          className="text-[10px] font-medium text-[#76b6ff]"
        >
          Manage projects
        </Link>
      </div>
      {repositories.length === 0 ? (
        <div className="p-8 text-center">
          <GitBranch className="mx-auto h-5 w-5 text-[#50679e]" />
          <p className="mt-3 text-xs font-medium text-white">
            No repository data yet
          </p>
          <p className="mt-1 text-[10px] text-[#7187bb]">
            Connect a GitHub repository to begin monitoring quality.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden lg:block">
            <table className="w-full text-left">
              <thead className="text-[9px] uppercase tracking-[.12em] text-[#5970a9]">
                <tr>
                  <th className="px-5 py-3 font-medium">Repository</th>
                  <th className="px-4 py-3 font-medium">Quality</th>
                  <th className="px-4 py-3 font-medium">Reviews</th>
                  <th className="px-4 py-3 font-medium">Open issues</th>
                  <th className="px-4 py-3 font-medium">Workflow</th>
                  <th className="px-4 py-3 font-medium">Tests</th>
                </tr>
              </thead>
              <tbody>
                {repositories.map((repo) => (
                  <tr
                    key={repo.id}
                    className="group border-t border-white/[0.055] transition hover:bg-[#17316b]/40"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#1a74ef]/15 text-[#56a5ff]">
                          <GitBranch className="h-3.5 w-3.5" />
                        </span>
                        <div>
                          <p className="text-xs font-medium text-[#eaf2ff]">
                            {repo.name}
                          </p>
                          <p className="max-w-[220px] truncate text-[9px] text-[#5f74a8]">
                            {repo.repository}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 text-xs font-semibold text-white">
                      {repo.score ?? "—"}
                    </td>
                    <td className="px-4 text-xs text-[#cfddfa]">
                      {repo.reviews}
                    </td>
                    <td
                      className={
                        repo.openIssues
                          ? "px-4 text-xs text-amber-200"
                          : "px-4 text-xs text-[#4ce0b7]"
                      }
                    >
                      {repo.openIssues}
                    </td>
                    <td
                      className={`px-4 text-[11px] capitalize ${statusTone(repo.workflow)}`}
                    >
                      {statusLabel(repo.workflow)}
                    </td>
                    <td className="px-4 text-xs text-[#cfddfa]">
                      {repo.tnrSuccessRate == null
                        ? "No data yet"
                        : `${repo.tnrSuccessRate}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 p-4 lg:hidden">
            {repositories.map((repo) => (
              <div
                key={repo.id}
                className="rounded-xl border border-white/[0.08] bg-[#091846]/55 p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-white">
                      {repo.name}
                    </p>
                    <p className="truncate text-[9px] text-[#5f74a8]">
                      {repo.repository}
                    </p>
                  </div>
                  <p className="text-lg font-semibold text-white">
                    {repo.score ?? "—"}
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10px]">
                  <span className={statusTone(repo.workflow)}>
                    {statusLabel(repo.workflow)}
                  </span>
                  <span className="text-[#b9caed]">{repo.openIssues} open</span>
                  <span className="text-[#b9caed]">
                    Tests{" "}
                    {repo.tnrSuccessRate == null
                      ? "—"
                      : `${repo.tnrSuccessRate}%`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function ActivityCard({
  reviews,
  critical,
  onSelectReview,
}: {
  reviews: Review[];
  critical: number;
  onSelectReview: (review: Review) => void;
}) {
  const rows = reviews.slice(0, 4);
  return (
    <section id="quality-signals" className="vision-card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="vision-micro">Quality signals</p>
          <h2 className="mt-1 text-sm font-semibold text-white">
            Recent AI reviews
          </h2>
        </div>
        <span className="text-[9px] text-[#53699f]">Recorded</span>
      </div>
      <div className="mt-4 space-y-2">
        {rows.length ? (
          rows.map((review) => (
            <button
              key={review.id}
              onClick={() => onSelectReview(review)}
              aria-label={`Open AI review for pull request ${review.prNumber}`}
              className="activity-row"
            >
              <span
                className={`activity-glyph ${review.status === "SUCCESS" ? "glyph-mint" : "glyph-rose"}`}
              >
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1 text-left">
                <b className="block truncate text-[11px] font-medium text-white">
                  AI review{" "}
                  {review.status === "SUCCESS"
                    ? "completed"
                    : "requires attention"}
                </b>
                <small className="block truncate text-[9px] text-[#697fb4]">
                  {review.repoFullName}
                </small>
              </span>
              <span className="text-[9px] text-[#53699f]">
                PR #{review.prNumber}
              </span>
            </button>
          ))
        ) : (
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-7 text-center">
            <Sparkles className="mx-auto h-5 w-5 text-[#50679e]" />
            <p className="mt-2 text-[11px] font-medium text-white">
              No activity yet
            </p>
            <p className="mt-1 text-[9px] text-[#697fb4]">
              Open or update a pull request to trigger an AI review.
            </p>
          </div>
        )}
      </div>
      {critical > 0 ? (
        <div className="mt-4 rounded-xl border border-rose-300/10 bg-rose-300/[0.055] p-3">
          <p className="flex items-center gap-2 text-[10px] font-medium text-rose-200">
            <CircleAlert className="h-3.5 w-3.5" />
            {critical} critical{" "}
            {critical === 1 ? "signal needs" : "signals need"} an owner
          </p>
          <Link
            href="/tickets"
            className="mt-2 inline-block text-[10px] font-medium text-[#76b6ff]"
          >
            Review signals
          </Link>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-emerald-300/10 bg-emerald-300/[0.04] p-3">
          <p className="flex items-center gap-2 text-[10px] font-medium text-[#4ce0b7]">
            <ShieldCheck className="h-3.5 w-3.5" />
            No critical quality signals
          </p>
        </div>
      )}
    </section>
  );
}

export default function CommandCenter({
  reviews,
  stats,
  overview,
  isLoading,
  isRefreshing,
  isError,
  onRefresh,
}: Props) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const totalReviews = stats?.totalReviews ?? reviews.length;
  const repoCount =
    stats?.uniqueRepos ??
    new Set(reviews.map((review) => review.repoFullName)).size;
  const live = overview?.metrics;
  const legacyMetrics = useMemo(
    () => [
      {
        icon: FolderKanban,
        label: "Projects",
        value: live?.projects ?? repoCount,
        loading: isLoading,
      },
      {
        icon: GitBranch,
        label: "Push CI runs",
        value: live?.pushes ?? "No data yet",
        loading: isLoading,
      },
      {
        icon: GitPullRequest,
        label: "Pull requests",
        value: live?.pullRequests ?? totalReviews,
        loading: isLoading,
      },
      {
        icon: Activity,
        label: "Merges",
        value: live?.merges ?? "No data yet",
        loading: isLoading,
      },
      {
        icon: TicketCheck,
        label: "Tickets",
        value: live?.tickets ?? "No data yet",
        loading: isLoading,
      },
      {
        icon: Bug,
        label: "Bugs",
        value: live?.bugs ?? "No data yet",
        tone: "mint" as const,
        loading: isLoading,
      },
      {
        icon: TestTube2,
        label: "Tests passed",
        value: live?.tnrPassed ?? "No data yet",
        tone: "mint" as const,
        loading: isLoading,
      },
      {
        icon: ShieldCheck,
        label: "Test success rate",
        value:
          live?.tnrSuccessRate == null
            ? "No data yet"
            : `${live.tnrSuccessRate}%`,
        tone: "mint" as const,
        loading: isLoading,
      },
      {
        icon: Workflow,
        label: "Workflows",
        value: live?.workflows ?? "No data yet",
        loading: isLoading,
      },
      {
        icon: Timer,
        label: "Avg. resolution",
        value:
          live?.averageResolutionHours == null
            ? "No data yet"
            : `${live.averageResolutionHours}h`,
        tone: "mint" as const,
        loading: isLoading,
      },
    ],
    [isLoading, live, repoCount, totalReviews],
  );
  const metrics = legacyMetrics;
  const reviewScore = (live?.reviewPassRate ?? 0) / 100;
  const workflowScore = (live?.workflowSuccessRate ?? 0) / 100;

  return (
    <div className={`vision-root ${sidebarOpen ? "sidebar-is-open" : ""}`}>
      <AppSidebar
        active="dashboard"
        className={`hidden lg:flex ${sidebarOpen ? "mobile-sidebar-open" : ""}`}
      />
      <div className="min-w-0 flex-1">
        <header className="vision-header">
          <button
            onClick={() => setSidebarOpen((open) => !open)}
            aria-label="Toggle navigation"
            className="vision-icon lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
          <p className="ml-2 text-xs font-medium text-[#a3b6e8] lg:ml-0">
            Dashboard
          </p>
          <AppUtilities
            showSearch
            onSearch={() => setSearchOpen(!searchOpen)}
            onRefresh={onRefresh}
            refreshing={isRefreshing}
          />
        </header>
        <main className="vision-main">
          <div className="dashboard-enter">
            {searchOpen && (
              <div className="search-glass">
                <Search className="h-4 w-4 text-[#67b5ff]" />
                <input
                  autoFocus
                  placeholder="Search reviews, repositories, tickets..."
                  className="w-full bg-transparent text-sm text-white outline-none placeholder:text-[#5d72a7]"
                />
              </div>
            )}
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {metrics.map((metric) => (
                <Metric key={metric.label} {...metric} />
              ))}
            </section>
            <section className="mt-3 grid gap-3 xl:grid-cols-[1.32fr_.68fr_.68fr]">
              <HeroCard
                critical={live?.criticalFindings ?? 0}
                openTickets={live?.openTickets ?? 0}
              />
              <section
                className="vision-card gauge-card quality-review-trigger"
                onClick={() => reviews[0] && setSelectedReview(reviews[0])}
                onKeyDown={(event) => {
                  if (
                    (event.key === "Enter" || event.key === " ") &&
                    reviews[0]
                  ) {
                    event.preventDefault();
                    setSelectedReview(reviews[0]);
                  }
                }}
                role="button"
                tabIndex={reviews[0] ? 0 : -1}
                aria-label={
                  reviews[0]
                    ? "Open latest AI code review"
                    : "No review available"
                }
              >
                <p className="vision-micro p-5 pb-0">Review processing</p>
                <Gauge
                  value={
                    live?.reviewPassRate == null
                      ? "—"
                      : `${live.reviewPassRate}%`
                  }
                  label="Completed"
                  color="blue"
                  score={reviewScore}
                />
                <p className="-mt-3 text-center text-[9px] text-[#6378ad]">
                  {live?.reviews
                    ? `${live.reviews} AI reviews analyzed`
                    : "No review data yet"}
                </p>
              </section>
              <section className="vision-card gauge-card">
                <p className="vision-micro p-5 pb-0">Automation reliability</p>
                <Gauge
                  value={
                    live?.workflowSuccessRate == null
                      ? "—"
                      : `${live.workflowSuccessRate}%`
                  }
                  label="Success rate"
                  color="mint"
                  score={workflowScore}
                />
                <p className="-mt-3 text-center text-[9px] text-[#6378ad]">
                  {live?.workflows
                    ? `${live.workflows} workflow runs`
                    : "No workflow data yet"}
                </p>
              </section>
            </section>
            <section className="mt-3 grid gap-3 xl:grid-cols-[1.38fr_.62fr]">
              <QualityChart trend={overview?.trend ?? []} />
              <AutomationCard overview={overview} />
            </section>
            <section className="mt-3 grid gap-3 xl:grid-cols-[1.38fr_.62fr]">
              <RepositoryTable
                repositories={overview?.repositoryHealth ?? []}
              />
              <ActivityCard
                reviews={reviews}
                critical={live?.criticalFindings ?? 0}
                onSelectReview={setSelectedReview}
              />
            </section>
            {isError && (
              <div className="error-glass">
                <span>
                  Live API data could not be refreshed. Showing the latest
                  snapshot.
                </span>
                <button onClick={onRefresh}>Retry</button>
              </div>
            )}
          </div>
        </main>
      </div>
      <ReviewModal
        review={selectedReview}
        onClose={() => setSelectedReview(null)}
      />
    </div>
  );
}
