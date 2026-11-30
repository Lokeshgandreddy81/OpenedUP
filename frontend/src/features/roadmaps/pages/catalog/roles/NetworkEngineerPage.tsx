import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  NETWORK_ENGINEER_CONTINUE_LEARNING,
  NETWORK_ENGINEER_MARKERS,
  NETWORK_ENGINEER_RELATED_ROADMAPS,
  NETWORK_ENGINEER_SECTIONS,
} from "./networkEngineerRoadmapData";

type NetworkEngineerPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const NetworkEngineerPage = (props: NetworkEngineerPageProps) => (
  <RoleRoadmapPage
    title="Network Engineer Roadmap"
    sections={NETWORK_ENGINEER_SECTIONS}
    markers={NETWORK_ENGINEER_MARKERS}
    relatedRoadmaps={NETWORK_ENGINEER_RELATED_ROADMAPS}
    continueLearning={NETWORK_ENGINEER_CONTINUE_LEARNING}
    {...props}
  />
);

export default NetworkEngineerPage;
