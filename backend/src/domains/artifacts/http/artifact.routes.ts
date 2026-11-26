import { Router } from "express";
import {
  ArtifactRequestSchema,
  ArtifactOrganizationRequestSchema,
  ImportArtifactsRequestSchema,
  SetArtifactSharingRequestSchema,
} from "@charan-interiors/contracts";
import { validateBody } from "../../../platform/http/middleware/validate.js";
import { asyncHandler } from "../../../platform/http/middleware/asyncHandler.js";
import type { ArtifactHandlers } from "./artifact.controller.js";

export function createArtifactRouter(controller: ArtifactHandlers): Router {
  const router = Router();
  router.get("/", asyncHandler(controller.listArtifacts));
  router.post("/", validateBody(ArtifactRequestSchema), asyncHandler(controller.createArtifact));
  router.put("/:id", validateBody(ArtifactRequestSchema), asyncHandler(controller.updateArtifact));
  router.patch(
    "/:id/organization",
    validateBody(ArtifactOrganizationRequestSchema),
    asyncHandler(controller.updateArtifactOrganization)
  );
  router.get("/:id/versions", asyncHandler(controller.listArtifactVersions));
  router.post(
    "/import",
    validateBody(ImportArtifactsRequestSchema),
    asyncHandler(controller.importArtifacts)
  );
  router.put(
    "/:id/share",
    validateBody(SetArtifactSharingRequestSchema),
    asyncHandler(controller.setArtifactShared)
  );
  router.delete("/:id", asyncHandler(controller.deleteArtifact));
  return router;
}
