'use client';

import { Review } from '../types';
import { X, GitPullRequest, User, Calendar, Copy, Check, Sparkles, FileCode, TestTube2 } from 'lucide-react';
import { useState } from 'react';

interface ReviewModalProps {
  review: Review | null;
  onClose: () => void;
}

export default function ReviewModal({ review, onClose }: ReviewModalProps) {
  const [activeTab, setActiveTab] = useState<'review' | 'tnr'>('review');
  const [copiedReview, setCopiedReview] = useState(false);
  const [copiedTnr, setCopiedTnr] = useState(false);

  if (!review) return null;

  const handleCopyReview = () => {
    navigator.clipboard.writeText(review.aiReview);
    setCopiedReview(true);
    setTimeout(() => setCopiedReview(false), 2000);
  };

  const handleCopyTnr = () => {
    navigator.clipboard.writeText(review.tnrScript || '// No TNR script generated.');
    setCopiedTnr(true);
    setTimeout(() => setCopiedTnr(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-4xl max-h-[88vh] bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950/50">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-white">AI Code Review #{review.prNumber}</h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  {review.status}
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-mono mt-0.5">{review.repoFullName}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Metadata Bar */}
        <div className="flex flex-wrap items-center gap-4 px-6 py-2.5 bg-zinc-950/30 border-b border-zinc-800/50 text-xs text-zinc-400">
          <div className="flex items-center space-x-1.5">
            <GitPullRequest className="h-3.5 w-3.5 text-indigo-400" />
            <span>PR #{review.prNumber}</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <User className="h-3.5 w-3.5 text-purple-400" />
            <span>{review.senderName}</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <Calendar className="h-3.5 w-3.5 text-emerald-400" />
            <span>{new Date(review.createdAt).toLocaleString()}</span>
          </div>
        </div>

        {/* Tab Navigation Bar */}
        <div className="flex items-center space-x-2 px-6 pt-3 bg-zinc-900 border-b border-zinc-800">
          <button
            onClick={() => setActiveTab('review')}
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 ${
              activeTab === 'review'
                ? 'border-indigo-500 text-white bg-zinc-800/60'
                : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/30'
            }`}
          >
            <FileCode className="h-4 w-4 text-indigo-400" />
            <span>AI Code Review</span>
          </button>

          <button
            onClick={() => setActiveTab('tnr')}
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 ${
              activeTab === 'tnr'
                ? 'border-purple-500 text-white bg-zinc-800/60'
                : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/30'
            }`}
          >
            <TestTube2 className="h-4 w-4 text-purple-400" />
            <span>Generated TNR Test Script (Jest)</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-6 overflow-y-auto flex-1 text-zinc-300 text-sm leading-relaxed">
          {activeTab === 'review' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-zinc-400 tracking-wider">AI Review Analysis</span>
                <button
                  onClick={handleCopyReview}
                  className="flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-700 text-xs transition"
                >
                  {copiedReview ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedReview ? 'Copied' : 'Copy Review'}</span>
                </button>
              </div>
              <div className="relative p-4 rounded-xl bg-zinc-950 border border-zinc-800/80 font-mono text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed text-zinc-200">
                {review.aiReview}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-semibold uppercase text-purple-400 tracking-wider">Jest Non-Regression Test Suite</span>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-purple-500/10 text-purple-300 border border-purple-500/20 font-mono">Jest / TS</span>
                </div>
                <button
                  onClick={handleCopyTnr}
                  className="flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-purple-900/30 text-purple-300 hover:text-white hover:bg-purple-800/50 border border-purple-500/30 text-xs transition"
                >
                  {copiedTnr ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedTnr ? 'Copied Code!' : 'Copy Code'}</span>
                </button>
              </div>

              {review.tnrScript ? (
                <div className="relative p-4 rounded-xl bg-zinc-950 border border-purple-900/40 font-mono text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed text-emerald-300">
                  {review.tnrScript}
                </div>
              ) : (
                <div className="p-8 text-center bg-zinc-950/50 rounded-xl border border-zinc-800 text-zinc-500 text-xs">
                  No TNR test script recorded for this review. New PR webhooks will automatically generate Jest test scripts.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-zinc-800 bg-zinc-950/50">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
