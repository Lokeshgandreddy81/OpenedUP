import React from "react";

export const ProjectsPageSkeleton: React.FC = () => {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading projects"
      className="fixed inset-0 bg-white flex flex-col font-sans animate-pulse"
    >
      {/* Top Header skeleton */}
      <div className="w-full h-14 bg-white border-b border-neutral-200/60 px-6 sm:px-8 md:px-10 lg:px-12 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-7 w-32 bg-neutral-200/70 rounded-full" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-neutral-100" />
          <div className="h-8 w-16 rounded-full bg-neutral-100" />
          <div className="h-8 w-24 rounded-full bg-neutral-900/20" />
        </div>
      </div>

      {/* Main content grid skeleton */}
      <div className="flex-1 px-6 sm:px-8 md:px-10 lg:px-12 py-8 w-full flex flex-col gap-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-2">
          <div className="h-44 rounded-2xl bg-white border border-neutral-200/60 p-5 flex flex-col justify-between">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-neutral-200/70" />
              <div className="h-5 w-32 bg-neutral-200/70 rounded-full" />
            </div>
            <div className="h-4 w-full bg-neutral-100 rounded-full" />
            <div className="h-4 w-20 bg-neutral-100 rounded-full" />
          </div>
          <div className="h-44 rounded-2xl bg-white border border-neutral-200/60 p-5 flex flex-col justify-between">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-neutral-200/70" />
              <div className="h-5 w-32 bg-neutral-200/70 rounded-full" />
            </div>
            <div className="h-4 w-full bg-neutral-100 rounded-full" />
            <div className="h-4 w-20 bg-neutral-100 rounded-full" />
          </div>
          <div className="h-44 rounded-2xl bg-white border border-neutral-200/60 p-5 flex flex-col justify-between">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-neutral-200/70" />
              <div className="h-5 w-32 bg-neutral-200/70 rounded-full" />
            </div>
            <div className="h-4 w-full bg-neutral-100 rounded-full" />
            <div className="h-4 w-20 bg-neutral-100 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectsPageSkeleton;
