import React from "react";
import { FeatureIntroCard } from "../../../app/components/FeatureIntroCard";

export interface BenchmarksIntroModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const BENCHMARKS_BACKGROUND_GRADIENT = `
  radial-gradient(ellipse 68% 48% at 94% 6%, rgba(225, 120, 50, 0.40) 0%, rgba(160, 75, 20, 0.20) 35%, transparent 72%),
  radial-gradient(ellipse 65% 50% at 50% 88%, rgba(22, 90, 210, 0.82) 0%, rgba(15, 60, 165, 0.52) 30%, rgba(8, 28, 90, 0.30) 58%, transparent 85%),
  linear-gradient(155deg, #020305 0%, #04060a 48%, #050a14 100%)
`;

export const BenchmarksIntroModal: React.FC<BenchmarksIntroModalProps> = ({ isOpen, onClose }) => {
  return (
    <FeatureIntroCard
      isOpen={isOpen}
      onClose={onClose}
      title="Benchmarks"
      subtitle="Rigorous Evaluation"
      backgroundGradient={BENCHMARKS_BACKGROUND_GRADIENT}
    />
  );
};

export default BenchmarksIntroModal;
