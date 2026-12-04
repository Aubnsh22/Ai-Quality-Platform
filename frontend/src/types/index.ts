export interface Review {
  id: number;
  projectId: number;
  prNumber: number;
  repoFullName: string;
  senderName: string;
  aiReview: string;
  tnrScript?: string | null;
  status: string;
  createdAt: string;
}

export interface Stats {
  totalReviews: number;
  uniqueRepos: number;
  latestReview: string | null;
}

export interface DashboardOverview {
  periodDays: number;
  metrics: {
    projects: number;
    pushes: number;
    pullRequests: number;
    merges: number;
    tickets: number;
    openTickets: number;
    criticalFindings: number;
    bugs: number;
    reviews: number;
    reviewPassRate: number | null;
    tnrPassed: number;
    tnrSuccessRate: number | null;
    workflows: number;
    workflowSuccessRate: number | null;
    averageResolutionHours: number | null;
  };
  trend: Array<{
    date: string;
    reviews: number;
    workflows: number;
    workflowSuccesses: number;
    workflowFailures: number;
    tickets: number;
    events: number;
  }>;
  repositoryHealth: Array<{
    id: number;
    name: string;
    repository: string;
    score: number | null;
    reviews: number;
    openIssues: number;
    workflow: string | null;
    tnrSuccessRate: number | null;
    lastActivity: string;
  }>;
}
