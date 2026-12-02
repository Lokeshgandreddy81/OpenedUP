import React from "react";
import { RoadmapExplorer } from "../../components/RoadmapExplorer";
import { RoadmapsIntroModal } from "../../components/RoadmapsIntroModal";
import { useFeatureIntroModal } from "../../../../app/hooks/useFeatureIntroModal";

export interface RoadmapsScreenProps {
  onBack?: () => void;
  isEmbedded?: boolean;
  onNavigateToChat?: (prompt?: string) => void;
}

export const RoadmapsScreen: React.FC<RoadmapsScreenProps> = ({
  onBack = () => {},
  isEmbedded = true,
  onNavigateToChat,
}) => {
  const { isOpen: isIntroOpen, closeIntro: handleCloseIntro } = useFeatureIntroModal("roadmaps");

  return (
    <div className="flex-1 w-full h-full min-w-0 overflow-hidden flex flex-col relative">
      <RoadmapExplorer
        onBack={onBack}
        isEmbedded={isEmbedded}
        onNavigateToChat={onNavigateToChat}
      />

      {/* First-Time Welcome Intro Modal */}
      <RoadmapsIntroModal isOpen={isIntroOpen} onClose={handleCloseIntro} />
    </div>
  );
};

export default RoadmapsScreen;
