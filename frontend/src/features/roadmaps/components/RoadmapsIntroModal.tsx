import React from "react";
import { FeatureIntroCard } from "../../../app/components/FeatureIntroCard";

export interface RoadmapsIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ROADMAPS_BACKGROUND_GRADIENT = `
  radial-gradient(ellipse 104% 54% at 100% 105%, rgba(175,137,255,.98) 0%, rgba(126,83,236,.92) 26%, rgba(91,54,197,.72) 50%, rgba(56,34,126,.38) 70%, transparent 86%),
  radial-gradient(ellipse 76% 44% at 2% 100%, rgba(80,43,196,.84) 0%, rgba(62,39,150,.58) 40%, rgba(35,28,83,.25) 69%, transparent 86%),
  radial-gradient(ellipse 72% 44% at 103% -4%, rgba(222,91,48,.84) 0%, rgba(166,67,38,.62) 29%, rgba(93,42,31,.3) 57%, transparent 81%),
  linear-gradient(145deg, #050607 0%, #030405 56%, #090713 100%)
`;

export const RoadmapsIntroModal: React.FC<RoadmapsIntroModalProps> = ({ isOpen, onClose }) => {
  return (
    <FeatureIntroCard
      isOpen={isOpen}
      onClose={onClose}
      title="Roadmaps"
      subtitle="Strategic Execution"
      backgroundGradient={ROADMAPS_BACKGROUND_GRADIENT}
    />
  );
};

export default RoadmapsIntroModal;
