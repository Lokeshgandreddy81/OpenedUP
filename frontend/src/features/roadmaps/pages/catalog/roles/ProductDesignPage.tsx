import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  PRODUCT_DESIGN_CONTINUE_LEARNING,
  PRODUCT_DESIGN_MARKERS,
  PRODUCT_DESIGN_RELATED_ROADMAPS,
  PRODUCT_DESIGN_SECTIONS,
} from "./productDesignRoadmapData";

export type ProductDesignPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const ProductDesignPage: React.FC<ProductDesignPageProps> = (props) => (
  <RoleRoadmapPage
    title="Product Design Roadmap"
    sections={PRODUCT_DESIGN_SECTIONS}
    markers={PRODUCT_DESIGN_MARKERS}
    relatedRoadmaps={PRODUCT_DESIGN_RELATED_ROADMAPS}
    continueLearning={PRODUCT_DESIGN_CONTINUE_LEARNING}
    {...props}
  />
);

export default ProductDesignPage;
