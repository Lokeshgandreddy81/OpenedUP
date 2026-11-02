import type { Request, Response } from "express";
import { getRequestIdentity } from "./identity.js";

/**
 * Enforces authenticated admin access.
 * Returns 401 if unauthenticated.
 * Returns 403 if authenticated but not an admin.
 * Returns true if the caller is an authenticated admin.
 */
export function checkAdminAccess(req: Request, res: Response): boolean {
  const allowDevHeaders =
    process.env["NODE_ENV"] !== "production" &&
    process.env["ALLOW_DEV_HEADER_AUTH"] === "true";

  const isAuthenticated = Boolean(
    req.principal?.uid || (allowDevHeaders && req.headers["x-user-id"])
  );

  if (!isAuthenticated) {
    res.status(401).json({
      error: "Authentication required.",
      requestId: req.id,
    });
    return false;
  }

  const identity = getRequestIdentity(req);
  if (identity.role !== "admin") {
    res.status(403).json({
      error: "Forbidden: administrator privileges required.",
      requestId: req.id,
    });
    return false;
  }

  return true;
}
