import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  SERVER_SIDE_GAME_DEV_CONTINUE_LEARNING,
  SERVER_SIDE_GAME_DEV_MARKERS,
  SERVER_SIDE_GAME_DEV_RELATED_ROADMAPS,
  SERVER_SIDE_GAME_DEV_SECTIONS,
} from "./serverSideGameDevRoadmapData";

type ServerSideGameDevPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const ServerSideGameDevPage = (props: ServerSideGameDevPageProps) => (
  <RoleRoadmapPage
    title="Server-Side Game Developer Roadmap"
    sections={SERVER_SIDE_GAME_DEV_SECTIONS}
    markers={SERVER_SIDE_GAME_DEV_MARKERS}
    relatedRoadmaps={SERVER_SIDE_GAME_DEV_RELATED_ROADMAPS}
    continueLearning={SERVER_SIDE_GAME_DEV_CONTINUE_LEARNING}
    {...props}
  />
);

export default ServerSideGameDevPage;
