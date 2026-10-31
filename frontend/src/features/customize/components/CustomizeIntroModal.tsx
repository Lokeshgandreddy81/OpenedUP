import React from "react";
import { FeatureIntroCard } from "../../../app/components/FeatureIntroCard";

export interface CustomizeIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CUSTOMIZE_BACKGROUND_GRADIENT = `
  radial-gradient(ellipse 64% 60% at -4% 76%, rgba(255,242,217,.96) 0%, rgba(220,205,181,.75) 25%, rgba(104,105,119,.40) 52%, transparent 78%),
  radial-gradient(ellipse 76% 62% at 2% 108%, rgba(20,190,235,.98) 0%, rgba(17,126,207,.82) 32%, rgba(14,72,150,.45) 61%, transparent 84%),
  radial-gradient(ellipse 80% 62% at 57% 109%, rgba(22,93,184,.90) 0%, rgba(18,66,145,.68) 38%, rgba(16,42,103,.34) 66%, transparent 87%),
  radial-gradient(ellipse 64% 58% at 105% 107%, rgba(128,225,30,.98) 0%, rgba(85,179,34,.78) 33%, rgba(44,111,55,.42) 62%, transparent 85%),
  radial-gradient(ellipse 55% 38% at 100% 59%, rgba(53,33,60,.22) 0%, transparent 78%),
  linear-gradient(155deg, #030405 0%, #020304 56%, #06101b 100%)
`;

export const CustomizeIntroModal: React.FC<CustomizeIntroModalProps> = ({ isOpen, onClose }) => {
  return (
    <FeatureIntroCard
      isOpen={isOpen}
      onClose={onClose}
      title="Customize"
      subtitle="Skills, Plugins, Providers"
      backgroundGradient={CUSTOMIZE_BACKGROUND_GRADIENT}
    />
  );
};

export default CustomizeIntroModal;
