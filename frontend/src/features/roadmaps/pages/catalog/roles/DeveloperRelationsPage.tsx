import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  DEVELOPER_RELATIONS_CONTINUE_LEARNING,
  DEVELOPER_RELATIONS_MARKERS,
  DEVELOPER_RELATIONS_RELATED_ROADMAPS,
  DEVELOPER_RELATIONS_SECTIONS,
} from "./developerRelationsRoadmapData";

type DeveloperRelationsPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const DeveloperRelationsPage = (props: DeveloperRelationsPageProps) => (
  <RoleRoadmapPage
    title="Developer Relations Roadmap"
    sections={DEVELOPER_RELATIONS_SECTIONS}
    markers={DEVELOPER_RELATIONS_MARKERS}
    relatedRoadmaps={DEVELOPER_RELATIONS_RELATED_ROADMAPS}
    continueLearning={DEVELOPER_RELATIONS_CONTINUE_LEARNING}
    {...props}
  />
);

export default DeveloperRelationsPage;
