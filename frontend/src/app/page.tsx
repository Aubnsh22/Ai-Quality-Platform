'use client';

import CommandCenter from '../components/CommandCenter';
import { useDashboardOverview, useReviews, useStats } from '../hooks/useReviews';

export default function Dashboard() {
  const reviewsQuery = useReviews();
  const statsQuery = useStats();
  const overviewQuery = useDashboardOverview();

  const refreshDashboard = () => {
    void reviewsQuery.refetch();
    void statsQuery.refetch();
    void overviewQuery.refetch();
  };

  return <CommandCenter reviews={reviewsQuery.data ?? []} stats={statsQuery.data} overview={overviewQuery.data} isLoading={reviewsQuery.isLoading || statsQuery.isLoading || overviewQuery.isLoading} isRefreshing={reviewsQuery.isFetching || statsQuery.isFetching || overviewQuery.isFetching} isError={reviewsQuery.isError || statsQuery.isError || overviewQuery.isError} onRefresh={refreshDashboard} />;
}
