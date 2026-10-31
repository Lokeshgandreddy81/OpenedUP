import React from "react";
import { FeatureIntroCard } from "../../../app/components/FeatureIntroCard";

export interface ChaptersIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CHAPTERS_BACKGROUND_GRADIENT = `
  radial-gradient(ellipse 95% 65% at 65% 98%, rgba(225, 95, 42, 0.95) 0%, rgba(185, 68, 28, 0.80) 30%, rgba(120, 40, 18, 0.45) 55%, transparent 82%),
  radial-gradient(ellipse 70% 50% at 100% 100%, rgba(255, 130, 65, 0.90) 0%, rgba(210, 80, 35, 0.65) 32%, transparent 75%),
  radial-gradient(ellipse 60% 45% at 5% 95%, rgba(130, 45, 20, 0.40) 0%, transparent 70%),
  linear-gradient(155deg, #020304 0%, #040507 45%, #0b0705 75%, #180b06 100%)
`;

export const ChaptersIntroModal: React.FC<ChaptersIntroModalProps> = ({ isOpen, onClose }) => {
  return (
    <FeatureIntroCard
      isOpen={isOpen}
      onClose={onClose}
      title="Chapters"
      subtitle="Ideas Broken Into Pieces"
      backgroundGradient={CHAPTERS_BACKGROUND_GRADIENT}
    />
  );
};

export default ChaptersIntroModal;
