import React, { useState } from "react";
import { RoadmapExplorer } from "../../components/RoadmapExplorer";
import { RoadmapsIntroModal } from "../../components/RoadmapsIntroModal";

export interface RoadmapsScreenProps {
  onBack?: () => void;
  isEmbedded?: boolean;
}

const ROADMAPS_INTRO_KEY = "sara_roadmaps_intro_seen_v1";

export const RoadmapsScreen: React.FC<RoadmapsScreenProps> = ({
  onBack = () => {},
  isEmbedded = true,
}) => {
  const [isIntroOpen, setIsIntroOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ROADMAPS_INTRO_KEY) !== "true";
    } catch {
      return false;
    }
  });

  const handleCloseIntro = () => {
    try {
      localStorage.setItem(ROADMAPS_INTRO_KEY, "true");
    } catch {
      // ignore
    }
    setIsIntroOpen(false);
  };

  return (
    <div className="flex-1 w-full h-full min-w-0 overflow-hidden flex flex-col relative">
      <RoadmapExplorer onBack={onBack} isEmbedded={isEmbedded} />

      {/* First-Time Welcome Intro Modal */}
      <RoadmapsIntroModal isOpen={isIntroOpen} onClose={handleCloseIntro} />
    </div>
  );
};

export default RoadmapsScreen;
