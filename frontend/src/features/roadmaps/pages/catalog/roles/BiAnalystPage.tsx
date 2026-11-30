import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  BI_ANALYST_CONTINUE_LEARNING,
  BI_ANALYST_MARKERS,
  BI_ANALYST_RELATED_ROADMAPS,
  BI_ANALYST_SECTIONS,
} from "./biAnalystRoadmapData";

type BiAnalystPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const BiAnalystPage = (props: BiAnalystPageProps) => (
  <RoleRoadmapPage
    title="BI Analyst Roadmap"
    sections={BI_ANALYST_SECTIONS}
    markers={BI_ANALYST_MARKERS}
    relatedRoadmaps={BI_ANALYST_RELATED_ROADMAPS}
    continueLearning={BI_ANALYST_CONTINUE_LEARNING}
    {...props}
  />
);

export default BiAnalystPage;
