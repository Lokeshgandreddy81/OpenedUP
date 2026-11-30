import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  BLOCKCHAIN_CONTINUE_LEARNING,
  BLOCKCHAIN_MARKERS,
  BLOCKCHAIN_RELATED_ROADMAPS,
  BLOCKCHAIN_SECTIONS,
} from "./blockchainRoadmapData";

export type BlockchainPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const BlockchainPage: React.FC<BlockchainPageProps> = (props) => (
  <RoleRoadmapPage
    title="Blockchain Developer Roadmap"
    sections={BLOCKCHAIN_SECTIONS}
    markers={BLOCKCHAIN_MARKERS}
    relatedRoadmaps={BLOCKCHAIN_RELATED_ROADMAPS}
    continueLearning={BLOCKCHAIN_CONTINUE_LEARNING}
    {...props}
  />
);

export default BlockchainPage;
