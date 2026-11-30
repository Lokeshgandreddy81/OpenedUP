import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  MLOPS_CONTINUE_LEARNING,
  MLOPS_MARKERS,
  MLOPS_RELATED_ROADMAPS,
  MLOPS_SECTIONS,
} from "./mlopsRoadmapData";

type MlOpsPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const MlOpsPage = (props: MlOpsPageProps) => (
  <RoleRoadmapPage
    title="MLOps Roadmap"
    sections={MLOPS_SECTIONS}
    markers={MLOPS_MARKERS}
    relatedRoadmaps={MLOPS_RELATED_ROADMAPS}
    continueLearning={MLOPS_CONTINUE_LEARNING}
    {...props}
  />
);

export default MlOpsPage;
