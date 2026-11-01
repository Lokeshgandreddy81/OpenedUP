import React, { useEffect } from "react";

interface CustomizePluginsTabProps {
  searchQuery?: string;
  onResetSearch?: () => void;
  subTab?: "Yours" | "Discover";
  onPluginsCountChange?: (installedCount: number, totalCount: number) => void;
}

export const CustomizePluginsTab: React.FC<CustomizePluginsTabProps> = ({
  onPluginsCountChange,
}) => {
  useEffect(() => {
    onPluginsCountChange?.(0, 0);
  }, [onPluginsCountChange]);

  return (
    <div className="mt-7 flex min-h-[300px] flex-col items-center justify-center rounded-3xl bg-neutral-50/60 p-10 text-center border-0">
      <h2 className="text-[17px] font-semibold text-neutral-900">Plugins are not available yet</h2>
      <p className="mt-2 max-w-md text-[13px] leading-relaxed text-neutral-500">
        This workspace doesn’t have any plugins to configure yet.
      </p>
    </div>
  );
};

export default CustomizePluginsTab;
