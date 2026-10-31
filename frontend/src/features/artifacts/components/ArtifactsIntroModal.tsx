import React from "react";
import { FeatureIntroCard } from "../../../app/components/FeatureIntroCard";

export interface ArtifactsIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ARTIFACTS_BACKGROUND_GRADIENT = `
  radial-gradient(ellipse 58% 50% at 106% 92%, rgba(216,241,255,.96) 0%, rgba(133,214,238,.83) 21%, rgba(80,158,223,.60) 42%, transparent 73%),
  radial-gradient(ellipse 69% 66% at 100% 62%, rgba(61,83,227,.88) 0%, rgba(49,49,190,.73) 37%, rgba(38,35,127,.42) 65%, transparent 86%),
  radial-gradient(ellipse 74% 73% at 89% 103%, rgba(101,71,204,.72) 0%, rgba(75,47,162,.48) 42%, transparent 75%),
  radial-gradient(ellipse 48% 45% at 72% 44%, rgba(14,29,87,.28) 0%, transparent 78%),
  linear-gradient(105deg, #030405 0%, #040508 43%, #070b1a 70%, #101a34 100%)
`;

export const ArtifactsIntroModal: React.FC<ArtifactsIntroModalProps> = ({ isOpen, onClose }) => {
  return (
    <FeatureIntroCard
      isOpen={isOpen}
      onClose={onClose}
      title="Artifacts"
      subtitle="Ideas, Made Tangible"
      backgroundGradient={ARTIFACTS_BACKGROUND_GRADIENT}
    />
  );
};

export default ArtifactsIntroModal;
