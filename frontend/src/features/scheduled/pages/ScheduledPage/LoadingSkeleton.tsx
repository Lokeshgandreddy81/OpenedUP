import React from "react";

export const ScheduledPageSkeleton: React.FC = () => {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading scheduled tasks"
      className="fixed inset-0 bg-white flex flex-col font-sans animate-pulse"
    >
      {/* Header bar skeleton */}
      <div className="w-full h-13 bg-white border-b border-neutral-100 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-full bg-neutral-200" />
          <div className="h-4 w-32 bg-neutral-200 rounded-full" />
        </div>
        <div className="h-8 w-28 bg-neutral-200 rounded-full border-0" />
      </div>

      {/* Main content area skeleton */}
      <div className="flex-1 p-8 max-w-5xl mx-auto w-full flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div className="h-8 w-60 bg-neutral-100 rounded-full border-0" />
          <div className="flex gap-2">
            <div className="h-8 w-20 bg-neutral-100 rounded-full border-0" />
            <div className="h-8 w-20 bg-neutral-100 rounded-full border-0" />
          </div>
        </div>

        <div className="flex flex-col gap-3 mt-4">
          <div className="h-20 rounded-2xl bg-neutral-100/70 p-4 flex items-center justify-between border-0">
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 rounded-xl bg-neutral-200" />
              <div className="flex flex-col gap-1.5">
                <div className="h-4 w-44 bg-neutral-200 rounded-full" />
                <div className="h-3 w-28 bg-neutral-200/60 rounded-full" />
              </div>
            </div>
            <div className="h-7 w-16 bg-neutral-200/60 rounded-full border-0" />
          </div>
          <div className="h-20 rounded-2xl bg-neutral-100/70 p-4 flex items-center justify-between border-0">
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 rounded-xl bg-neutral-200" />
              <div className="flex flex-col gap-1.5">
                <div className="h-4 w-44 bg-neutral-200 rounded-full" />
                <div className="h-3 w-28 bg-neutral-200/60 rounded-full" />
              </div>
            </div>
            <div className="h-7 w-16 bg-neutral-200/60 rounded-full border-0" />
          </div>
          <div className="h-20 rounded-2xl bg-neutral-100/70 p-4 flex items-center justify-between border-0">
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 rounded-xl bg-neutral-200" />
              <div className="flex flex-col gap-1.5">
                <div className="h-4 w-44 bg-neutral-200 rounded-full" />
                <div className="h-3 w-28 bg-neutral-200/60 rounded-full" />
              </div>
            </div>
            <div className="h-7 w-16 bg-neutral-200/60 rounded-full border-0" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ScheduledPageSkeleton;
