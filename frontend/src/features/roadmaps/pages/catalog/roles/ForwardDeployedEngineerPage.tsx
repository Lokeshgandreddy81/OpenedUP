import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  FDE_CONTINUE_LEARNING,
  FDE_MARKERS,
  FDE_RELATED_ROADMAPS,
  FDE_SECTIONS,
} from "./forwardDeployedEngineerRoadmapData";

type ForwardDeployedEngineerPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const ForwardDeployedEngineerPage = (props: ForwardDeployedEngineerPageProps) => (
  <RoleRoadmapPage
    title="FDE"
    sections={FDE_SECTIONS}
    markers={FDE_MARKERS}
    relatedRoadmaps={FDE_RELATED_ROADMAPS}
    continueLearning={FDE_CONTINUE_LEARNING}
    {...props}
  />
);

export default ForwardDeployedEngineerPage;
