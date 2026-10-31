import React from "react";
import { FeatureIntroCard } from "../../../app/components/FeatureIntroCard";

export interface ScheduledIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SCHEDULED_BACKGROUND_GRADIENT = `
  radial-gradient(ellipse 78% 40% at -2% -4%, rgba(18,91,55,.68) 0%, rgba(12,56,38,.44) 35%, rgba(7,25,21,.18) 64%, transparent 84%),
  radial-gradient(ellipse 92% 59% at 0% 105%, rgba(255,119,62,.98) 0%, rgba(236,91,60,.88) 29%, rgba(183,56,91,.60) 53%, transparent 83%),
  radial-gradient(ellipse 86% 57% at 104% 103%, rgba(126,96,255,.98) 0%, rgba(91,71,233,.86) 31%, rgba(67,56,177,.57) 57%, transparent 85%),
  radial-gradient(ellipse 64% 39% at 54% 90%, rgba(177,53,103,.48) 0%, rgba(105,34,84,.28) 48%, transparent 79%),
  linear-gradient(145deg, #030506 0%, #020304 55%, #080710 100%)
`;

export const ScheduledIntroModal: React.FC<ScheduledIntroModalProps> = ({ isOpen, onClose }) => {
  return (
    <FeatureIntroCard
      isOpen={isOpen}
      onClose={onClose}
      title="Scheduled Tasks"
      subtitle="Autonomous Continuity"
      backgroundGradient={SCHEDULED_BACKGROUND_GRADIENT}
    />
  );
};

export default ScheduledIntroModal;
