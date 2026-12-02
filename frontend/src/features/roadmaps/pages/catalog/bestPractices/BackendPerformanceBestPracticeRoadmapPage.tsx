import React from "react";
import { Gauge } from "lucide-react";
import { BestPracticeRoadmapPage } from "../../../components/BestPracticeRoadmapPage";
import {
  BACKEND_PERFORMANCE_CONTINUE_LEARNING,
  BACKEND_PERFORMANCE_MARKERS,
  BACKEND_PERFORMANCE_METRICS,
  BACKEND_PERFORMANCE_RELATED_ROADMAPS,
  BACKEND_PERFORMANCE_SECTIONS,
} from "./backendPerformanceBestPracticeData";

export interface BackendPerformanceBestPracticeRoadmapPageProps {
  onBack?: () => void;
  backLabel?: string;
  onSelectRoadmap?: (roadmapId: string) => void;
}

export const BackendPerformanceBestPracticeRoadmapPage: React.FC<
  BackendPerformanceBestPracticeRoadmapPageProps
> = (props) => (
  <BestPracticeRoadmapPage
    roadmapId="best-practice-backend-performance"
    title="Backend Performance"
    badgeIcon={<Gauge size={14} strokeWidth={1.8} className="text-neutral-500" />}
    sections={BACKEND_PERFORMANCE_SECTIONS}
    markers={BACKEND_PERFORMANCE_MARKERS}
    metrics={BACKEND_PERFORMANCE_METRICS}
    relatedRoadmaps={BACKEND_PERFORMANCE_RELATED_ROADMAPS}
    continueLearning={BACKEND_PERFORMANCE_CONTINUE_LEARNING}
    {...props}
  />
);

export default BackendPerformanceBestPracticeRoadmapPage;
