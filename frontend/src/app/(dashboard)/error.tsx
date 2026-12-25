'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Workspace error boundary caught:', error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#0f1116] border border-[#1f232d] rounded-md p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-red-500/10 border border-red-500/25 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-4 h-4 text-red-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Workspace Error</h2>
            <p className="text-xs text-[#9ca3af]">An unexpected error interrupted this view.</p>
          </div>
        </div>

        <p className="text-xs font-mono text-[#9ca3af] bg-[#090a0d] border border-[#1f232d] rounded p-3 break-words">
          {error?.message || 'Unknown rendering error'}
        </p>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={reset}
            className="cyber-btn-primary text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry View
          </button>
          <Link href="/dashboard" className="cyber-btn-secondary text-xs">
            Return to Command Center
          </Link>
        </div>
      </div>
    </div>
  );
}
