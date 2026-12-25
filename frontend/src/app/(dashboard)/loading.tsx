import React from 'react';

export default function DashboardLoading() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-xs font-mono text-[#9ca3af]">
        <span className="w-4 h-4 border-2 border-[#1f232d] border-t-[#3b82f6] rounded-full animate-spin" />
        <span>Loading workspace...</span>
      </div>
    </div>
  );
}
