import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  GAME_DEVELOPER_CONTINUE_LEARNING,
  GAME_DEVELOPER_MARKERS,
  GAME_DEVELOPER_RELATED_ROADMAPS,
  GAME_DEVELOPER_SECTIONS,
} from "./gameDeveloperRoadmapData";

type GameDeveloperPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const GameDeveloperPage = (props: GameDeveloperPageProps) => (
  <RoleRoadmapPage
    title="Game Developer Roadmap"
    sections={GAME_DEVELOPER_SECTIONS}
    markers={GAME_DEVELOPER_MARKERS}
    relatedRoadmaps={GAME_DEVELOPER_RELATED_ROADMAPS}
    continueLearning={GAME_DEVELOPER_CONTINUE_LEARNING}
    {...props}
  />
);

export default GameDeveloperPage;
