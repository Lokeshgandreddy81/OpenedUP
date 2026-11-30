import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  ENGINEERING_MANAGER_CONTINUE_LEARNING,
  ENGINEERING_MANAGER_MARKERS,
  ENGINEERING_MANAGER_RELATED_ROADMAPS,
  ENGINEERING_MANAGER_SECTIONS,
} from "./engineeringManagerRoadmapData";

type EngineeringManagerPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const EngineeringManagerPage = (props: EngineeringManagerPageProps) => (
  <RoleRoadmapPage
    title="Engineering Manager Roadmap"
    sections={ENGINEERING_MANAGER_SECTIONS}
    markers={ENGINEERING_MANAGER_MARKERS}
    relatedRoadmaps={ENGINEERING_MANAGER_RELATED_ROADMAPS}
    continueLearning={ENGINEERING_MANAGER_CONTINUE_LEARNING}
    {...props}
  />
);

export default EngineeringManagerPage;
