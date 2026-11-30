import React from "react";
import {
  ANDROID_CONTINUE_LEARNING,
  ANDROID_MARKERS,
  ANDROID_RELATED_ROADMAPS,
  ANDROID_SECTIONS,
} from "./androidRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

type AndroidPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const AndroidPage: React.FC<AndroidPageProps> = (props) => (
  <RoleRoadmapPage
    title="Android Developer"
    sections={ANDROID_SECTIONS}
    markers={ANDROID_MARKERS}
    relatedRoadmaps={ANDROID_RELATED_ROADMAPS}
    continueLearning={ANDROID_CONTINUE_LEARNING}
    {...props}
  />
);

export default AndroidPage;
