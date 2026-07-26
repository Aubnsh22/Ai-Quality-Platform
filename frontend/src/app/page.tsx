'use client';

import { useState } from 'react';
import Header from '../components/Header';
import StatCard from '../components/StatCard';
import ReviewTable from '../components/ReviewTable';
import ReviewModal from '../components/ReviewModal';
import { useReviews, useStats, useDeleteReview } from '../hooks/useReviews';
import { Review } from '../types';
import { FileCode, FolderGit2, Clock, Sparkles, Terminal } from 'lucide-react';

export default function Dashboard() {
  const { data: reviews = [], isLoading: isLoadingReviews, isFetching, refetch } = useReviews();
  const { data: stats } = useStats();
  const deleteReviewMutation = useDeleteReview();

  const [selectedReview, setSelectedReview] = useState<Review | null>(null);

  const totalCount = stats?.totalReviews ?? (Array.isArray(reviews) ? reviews.length : 0);
  const uniqueCount = stats?.uniqueRepos ?? (Array.isArray(reviews) ? new Set(reviews.map((r) => r.repoFullName)).size : 0);

  const latestDateFormatted = stats?.latestReview
    ? new Date(stats.latestReview).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'None';

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col font-sans">
      {/* Header */}
      <Header onRefresh={() => refetch()} isFetching={isFetching} />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Hero Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-indigo-950/40 via-zinc-900/60 to-purple-950/40 p-6 rounded-2xl border border-zinc-800/80 shadow-xl">
          <div>
            <div className="flex items-center space-x-2 text-xs font-semibold text-indigo-400 uppercase tracking-wider">
              <Sparkles className="h-4 w-4" />
              <span>AI Software Quality Control</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1 tracking-tight">
              Automated Code Review Dashboard
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
              Monitor, analyze, and inspect AI-generated code reviews across all GitHub pull requests in real time.
            </p>
          </div>

          <div className="flex items-center space-x-3 bg-zinc-900/80 px-4 py-2.5 rounded-xl border border-zinc-800 text-xs font-mono text-zinc-300">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <span>Webhook: POST /api/webhook/github</span>
          </div>
        </div>

        {/* Stat Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard
            title="Total Reviews"
            value={totalCount}
            subtext="PR code reviews generated"
            icon={FileCode}
            gradient="from-indigo-600 to-blue-600"
          />
          <StatCard
            title="Unique Repositories"
            value={uniqueCount}
            subtext="Active GitHub projects monitored"
            icon={FolderGit2}
            gradient="from-purple-600 to-pink-600"
          />
          <StatCard
            title="Latest Activity"
            value={latestDateFormatted}
            subtext={stats?.latestReview ? new Date(stats.latestReview).toLocaleDateString() : 'No reviews recorded'}
            icon={Clock}
            gradient="from-emerald-600 to-teal-600"
          />
        </div>

        {/* Review Table */}
        <ReviewTable
          reviews={reviews}
          isLoading={isLoadingReviews}
          onViewReview={(review) => setSelectedReview(review)}
          onDeleteReview={(id) => deleteReviewMutation.mutate(id)}
          isDeleting={deleteReviewMutation.isPending}
        />
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 bg-zinc-950 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-xs text-zinc-500">
          <p>© 2026 AI Quality Platform. Powered by Groq AI, Express.js, Prisma MySQL & Next.js.</p>
        </div>
      </footer>

      {/* Review Modal Drawer */}
      <ReviewModal
        review={selectedReview}
        onClose={() => setSelectedReview(null)}
      />
    </div>
  );
}
