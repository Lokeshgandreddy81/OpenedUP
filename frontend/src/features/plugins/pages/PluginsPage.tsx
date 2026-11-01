import React from "react";
import { CustomizePluginsTab } from "../components/CustomizePluginsTab";

export const PluginsScreen: React.FC = () => {
  return (
    <div className="h-full w-full flex-1 overflow-y-auto bg-white font-sans">
      <div className="flex w-full flex-col px-6 pb-8 pt-7 sm:px-8 md:px-10 md:pt-8 lg:px-12 max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-[28px] font-serif font-normal tracking-tight text-neutral-900 md:text-[30px]">
            Plugins
          </h1>
          <p className="text-[12px] text-neutral-500 mt-1">
            Extend your chat and workspace workflows with modular extensions and capabilities.
          </p>
        </div>

        <CustomizePluginsTab />
      </div>
    </div>
  );
};

export default PluginsScreen;
