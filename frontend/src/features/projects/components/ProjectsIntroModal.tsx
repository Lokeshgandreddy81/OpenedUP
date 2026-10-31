import React from "react";
import { FeatureIntroCard } from "../../../app/components/FeatureIntroCard";

export interface ProjectsIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PROJECTS_BACKGROUND_GRADIENT = `
  radial-gradient(ellipse 84% 45% at 101% -4%, rgba(149,188,203,.88) 0%, rgba(97,131,148,.66) 31%, rgba(46,66,79,.34) 59%, transparent 83%),
  radial-gradient(ellipse 104% 62% at -5% 107%, rgba(255,116,72,.98) 0%, rgba(238,84,50,.88) 29%, rgba(172,55,37,.55) 54%, rgba(65,30,25,.19) 74%, transparent 87%),
  radial-gradient(ellipse 76% 49% at 59% 95%, rgba(112,51,39,.24) 0%, transparent 77%),
  linear-gradient(145deg, #030506 0%, #020304 55%, #090b0d 100%)
`;

export const ProjectsIntroModal: React.FC<ProjectsIntroModalProps> = ({ isOpen, onClose }) => {
  return (
    <FeatureIntroCard
      isOpen={isOpen}
      onClose={onClose}
      title="Projects"
      subtitle="Structure for Deep Work"
      backgroundGradient={PROJECTS_BACKGROUND_GRADIENT}
    />
  );
};

export default ProjectsIntroModal;
