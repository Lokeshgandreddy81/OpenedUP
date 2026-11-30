import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  PRODUCT_MANAGER_CONTINUE_LEARNING,
  PRODUCT_MANAGER_MARKERS,
  PRODUCT_MANAGER_RELATED_ROADMAPS,
  PRODUCT_MANAGER_SECTIONS,
} from "./productManagerRoadmapData";

type ProductManagerPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const ProductManagerPage = (props: ProductManagerPageProps) => (
  <RoleRoadmapPage
    title="Product Manager Roadmap"
    sections={PRODUCT_MANAGER_SECTIONS}
    markers={PRODUCT_MANAGER_MARKERS}
    relatedRoadmaps={PRODUCT_MANAGER_RELATED_ROADMAPS}
    continueLearning={PRODUCT_MANAGER_CONTINUE_LEARNING}
    {...props}
  />
);

export default ProductManagerPage;
