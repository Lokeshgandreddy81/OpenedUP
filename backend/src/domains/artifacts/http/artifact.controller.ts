import type { RequestHandler } from "express";
import type {
  ArtifactOrganizationRequest,
  ArtifactRequest,
  ImportArtifactsRequest,
} from "@charan-interiors/contracts";
import type { ArtifactRepository } from "../repositories/artifactRepository.js";

export interface ArtifactHandlers {
  listArtifacts: RequestHandler;
  createArtifact: RequestHandler;
  updateArtifact: RequestHandler;
  updateArtifactOrganization: RequestHandler;
  listArtifactVersions: RequestHandler;
  importArtifacts: RequestHandler;
  setArtifactShared: RequestHandler;
  deleteArtifact: RequestHandler;
}

export function createArtifactHandlers(artifacts: ArtifactRepository): ArtifactHandlers {
  return {
    async listArtifacts(req, res) {
      res.json({ artifacts: await artifacts.list(req.principal!.uid) });
    },
    async createArtifact(req, res) {
      const artifact = await artifacts.create(req.principal!.uid, req.body as ArtifactRequest);
      res.status(201).json({ artifact });
    },
    async updateArtifact(req, res) {
      const artifact = await artifacts.update(
        req.principal!.uid,
        req.params["id"]!,
        req.body as ArtifactRequest
      );
      if (!artifact) {
        res.status(404).json({ error: "Artifact not found.", requestId: req.id });
        return;
      }
      res.json({ artifact });
    },
    async updateArtifactOrganization(req, res) {
      const artifact = await artifacts.updateOrganization(
        req.principal!.uid,
        req.params["id"]!,
        req.body as ArtifactOrganizationRequest
      );
      if (!artifact) {
        res.status(404).json({ error: "Artifact not found.", requestId: req.id });
        return;
      }
      res.json({ artifact });
    },
    async listArtifactVersions(req, res) {
      const versions = await artifacts.versions(req.principal!.uid, req.params["id"]!);
      if (!versions) {
        res.status(404).json({ error: "Artifact not found.", requestId: req.id });
        return;
      }
      res.json({ versions });
    },
    async importArtifacts(req, res) {
      const result = await artifacts.import(req.principal!.uid, req.body as ImportArtifactsRequest);
      res.json(result);
    },
    async setArtifactShared(req, res) {
      const isShared = (req.body as { isShared: boolean }).isShared;
      if (!(await artifacts.setShared(req.principal!.uid, req.params["id"]!, isShared))) {
        res.status(404).json({ error: "Artifact not found.", requestId: req.id });
        return;
      }
      res.json({ ok: true, isShared });
    },
    async deleteArtifact(req, res) {
      await artifacts.delete(req.principal!.uid, req.params["id"]!);
      res.status(204).end();
    },
  };
}
