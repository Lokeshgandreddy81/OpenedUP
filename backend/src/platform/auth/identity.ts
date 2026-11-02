import type { Request } from "express";

export interface RequestIdentity {
  userId: string;
  orgId: string | null;
  role: "user" | "admin";
}

export function assertSafeEnvironment(): void {
  if (process.env["NODE_ENV"] === "production" && process.env["ALLOW_DEV_HEADER_AUTH"] === "true") {
    throw new Error("FATAL: ALLOW_DEV_HEADER_AUTH cannot be enabled in production environments.");
  }
}

export function getRequestIdentity(req: Request): RequestIdentity {
  assertSafeEnvironment();

  if (process.env["NODE_ENV"] === "production") {
    const principal = req.principal;
    if (!principal?.uid) throw new Error("An authenticated Supabase identity is required.");
    return {
      userId: principal.uid,
      orgId: principal.orgId || null,
      role: principal.role === "admin" ? "admin" : "user",
    };
  }

  // Development & testing identity resolution - ONLY permitted if explicitly enabled
  const allowDevHeaders = process.env["ALLOW_DEV_HEADER_AUTH"] === "true";

  const userId =
    (allowDevHeaders && (req.headers["x-user-id"] as string)) ||
    req.principal?.uid ||
    process.env["DEV_USER_ID"] ||
    "dev-user";

  const orgId =
    (allowDevHeaders && (req.headers["x-org-id"] as string)) ||
    req.principal?.orgId ||
    process.env["DEV_ORG_ID"] ||
    null;

  let role: "user" | "admin" =
    req.principal?.role === "admin"
      ? "admin"
      : (process.env["DEV_ROLE"] as "user" | "admin") || "user";

  if (allowDevHeaders) {
    if (req.headers["x-is-admin"] === "true" || req.headers["x-role"] === "admin") {
      role = "admin";
    } else if (req.headers["x-is-admin"] === "false" || req.headers["x-role"] === "user") {
      role = "user";
    }
  }

  return { userId, orgId, role };
}
