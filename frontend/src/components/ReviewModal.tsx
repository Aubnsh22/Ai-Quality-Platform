'use client';

import { Review } from '../types';
import { X, GitPullRequest, User, Calendar, Copy, Check, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface ReviewModalProps {
  review: Review | null;
  onClose: () => void;
}

export default function ReviewModal({ review, onClose }: ReviewModalProps) {
  const [copied, setCopied] = useState(false);

  if (!review) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(review.aiReview);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-3xl max-h-[85vh] bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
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
        <div className="flex flex-wrap items-center gap-4 px-6 py-3 bg-zinc-950/30 border-b border-zinc-800/50 text-xs text-zinc-400">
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

        {/* Modal Body - AI Review Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-zinc-300 text-sm leading-relaxed font-sans">
          <div className="relative p-4 rounded-xl bg-zinc-950 border border-zinc-800/80 font-mono text-xs overflow-x-auto whitespace-pre-wrap">
            {review.aiReview}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800 bg-zinc-950/50">
          <button
            onClick={handleCopy}
            className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-200 hover:text-white hover:bg-zinc-700 text-xs font-medium transition"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copied to Clipboard' : 'Copy Review'}</span>
          </button>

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
