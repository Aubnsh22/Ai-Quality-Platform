export interface Review {
  id: number;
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
