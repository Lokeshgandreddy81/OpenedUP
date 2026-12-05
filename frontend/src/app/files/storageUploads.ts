import { authenticatedChatFetch } from "../api/chatApi";
import { requireSupabase, supabaseUrl } from "../integrations/supabaseClient";

export type UploadPurpose = "pdf" | "image" | "skill-package" | "project-snapshot";

function contentTypeFor(file: Blob, fileName: string, purpose: UploadPurpose): string {
  if (purpose === "pdf") return "application/pdf";
  if (purpose === "skill-package") {
    if (/\.zip$/i.test(fileName)) return "application/zip";
    if (/\.(md|markdown)$/i.test(fileName)) return "text/markdown";
    return "text/plain";
  }
  if (purpose === "project-snapshot") return "application/json";
  const type = file.type.toLowerCase().split(";")[0]?.trim();
  return type === "image/jpg" ? "image/jpeg" : type || "image/jpeg";
}

export function base64ToBlob(base64Data: string, contentType: string): Blob {
  const cleanBase64 = base64Data.includes(",")
    ? base64Data.slice(base64Data.indexOf(",") + 1)
    : base64Data;
  const binary = atob(cleanBase64.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: contentType });
}

export async function uploadBlobForProcessing(
  file: Blob,
  fileName: string,
  purpose: UploadPurpose,
  expectedUserId?: string,
  signal?: AbortSignal
): Promise<string> {
  if (signal?.aborted) throw new DOMException("Upload cancelled", "AbortError");
  const contentType = contentTypeFor(file, fileName, purpose);
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (expectedUserId) headers["X-Expected-User-Id"] = expectedUserId;
  const response = await authenticatedChatFetch(
    "/api/uploads/signed",
    {
      method: "POST",
      headers,
      body: JSON.stringify({ purpose, fileName, contentType, sizeBytes: file.size }),
      ...(signal ? { signal } : {}),
    },
    expectedUserId
  );
  const raw: unknown = await response.json().catch(() => null);
  const record =
    raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  const bucket = typeof record?.bucket === "string" ? record.bucket : "";
  const objectKey = typeof record?.path === "string" ? record.path : "";
  const token = typeof record?.token === "string" ? record.token : "";
  const errorMsg = typeof record?.error === "string" ? record.error : "";
  if (!response.ok || !bucket || !objectKey || !token) {
    throw new Error(errorMsg || `Could not prepare ${fileName} for upload.`);
  }
  const data = { bucket, path: objectKey, token };

  if (signal?.aborted) throw new DOMException("Upload cancelled", "AbortError");
  if (signal) {
    const objectPath = `${data.bucket}/${data.path}`.split("/").map(encodeURIComponent).join("/");
    const uploadUrl = new URL(
      `/storage/v1/object/upload/sign/${objectPath}`,
      `${supabaseUrl.replace(/\/$/, "")}/`
    );
    uploadUrl.searchParams.set("token", data.token);
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file);
    const uploadResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "x-upsert": "false" },
      body,
      signal,
    });
    if (!uploadResponse.ok) {
      const uploadError = (await uploadResponse.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      throw new Error(
        `Could not upload ${fileName}: ${uploadError.message || uploadError.error || uploadResponse.statusText}`
      );
    }
    return data.path;
  }

  const { error } = await requireSupabase()
    .storage.from(data.bucket)
    .uploadToSignedUrl(data.path, data.token, file, { contentType, upsert: false });
  if (error) throw new Error(`Could not upload ${fileName}: ${error.message}`);
  return data.path;
}
