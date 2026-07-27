'use client';

import { useState } from 'react';
import { Review } from '../types';
import { Eye, Trash2, Search, GitPullRequest, User, Calendar, ExternalLink, Inbox } from 'lucide-react';

interface ReviewTableProps {
  reviews: Review[];
  isLoading: boolean;
  onViewReview: (review: Review) => void;
  onDeleteReview: (id: number) => void;
  isDeleting?: boolean;
}

export default function ReviewTable({
  reviews,
  isLoading,
  onViewReview,
  onDeleteReview,
}: ReviewTableProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredReviews = reviews.filter((review) => {
    const term = searchTerm.toLowerCase();
    return (
      review.repoFullName.toLowerCase().includes(term) ||
      review.senderName.toLowerCase().includes(term) ||
      review.prNumber.toString().includes(term)
    );
  });

  return (
    <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl overflow-hidden backdrop-blur-xl shadow-xl">
      {/* Table Controls */}
      <div className="p-4 border-b border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center space-x-2">
          <h3 className="text-base font-bold text-white">Recent Code Reviews</h3>
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-400">
            {filteredReviews.length}
          </span>
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            placeholder="Filter by repo, PR #, author..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-zinc-300">
          <thead className="bg-zinc-950/60 text-xs text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
            <tr>
              <th className="px-6 py-3">PR</th>
              <th className="px-6 py-3">Repository</th>
              <th className="px-6 py-3">Author</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3">Automation</th>
              <th className="px-6 py-3">Date</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="px-6 py-4"><div className="h-4 bg-zinc-800 rounded w-12" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-zinc-800 rounded w-36" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-zinc-800 rounded w-24" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-zinc-800 rounded w-16" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-zinc-800 rounded w-20" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-zinc-800 rounded w-24" /></td>
                  <td className="px-6 py-4 text-right"><div className="h-4 bg-zinc-800 rounded w-20 ml-auto" /></td>
                </tr>
              ))
            ) : filteredReviews.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-zinc-500">
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <Inbox className="h-10 w-10 text-zinc-600" />
                    <p className="text-sm font-medium">No code reviews found.</p>
                    <p className="text-xs text-zinc-600 max-w-sm">
                      Trigger a GitHub Pull Request event or send a webhook payload to test automated reviews!
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredReviews.map((review) => (
                <tr key={review.id} className="hover:bg-zinc-800/40 transition">
                  <td className="px-6 py-4 font-mono font-semibold text-white">
                    <div className="flex items-center space-x-1.5">
                      <GitPullRequest className="h-4 w-4 text-indigo-400" />
                      <span>#{review.prNumber}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-medium text-zinc-200">
                    <span className="hover:underline cursor-pointer flex items-center space-x-1">
                      <span>{review.repoFullName}</span>
                      <ExternalLink className="h-3 w-3 text-zinc-500" />
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-1.5">
                      <User className="h-3.5 w-3.5 text-purple-400" />
                      <span>{review.senderName}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {review.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-500/10 text-teal-400 border border-teal-500/20">
                      <span>✅</span>
                      <span>Notified</span>
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-zinc-400">
                    <div className="flex items-center space-x-1.5">
                      <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                      <span>{new Date(review.createdAt).toLocaleDateString()}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        onClick={() => onViewReview(review)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white border border-indigo-500/20 text-xs font-semibold transition flex items-center space-x-1.5"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View Review</span>
                      </button>

                      <button
                        onClick={() => {
                          if (confirm(`Delete review for PR #${review.prNumber}?`)) {
                            onDeleteReview(review.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition"
                        title="Delete Review"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
