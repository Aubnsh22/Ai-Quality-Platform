'use client';

import CommandCenter from '../components/CommandCenter';
import { useDashboardOverview, useReviews, useStats } from '../hooks/useReviews';
import { useEffect, useState } from 'react';

export default function Dashboard() {
  const [projectVersion, setProjectVersion] = useState(0);
  useEffect(() => {
    const refreshProject = () => setProjectVersion((value) => value + 1);
    window.addEventListener('quality-project-change', refreshProject);
    return () => window.removeEventListener('quality-project-change', refreshProject);
  }, []);
  const reviewsQuery = useReviews(true, projectVersion);
  const statsQuery = useStats();
  const overviewQuery = useDashboardOverview(true, projectVersion);

  const refreshDashboard = () => {
    void reviewsQuery.refetch();
    void statsQuery.refetch();
    void overviewQuery.refetch();
  };

  return <CommandCenter reviews={reviewsQuery.data ?? []} stats={statsQuery.data} overview={overviewQuery.data} isLoading={reviewsQuery.isLoading || statsQuery.isLoading || overviewQuery.isLoading} isRefreshing={reviewsQuery.isFetching || statsQuery.isFetching || overviewQuery.isFetching} isError={reviewsQuery.isError || statsQuery.isError || overviewQuery.isError} onRefresh={refreshDashboard} />;
}
