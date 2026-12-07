import type { ChatAttachmentFile } from "../../../app/files/chatAttachments";

export type AttachmentByteFetcher = (
  url: string,
  init: RequestInit,
  expectedUserId: string
) => Promise<Response>;

const IMAGE_EXTENSION_RE = /\.(png|jpe?g|webp|gif)$/i;
const DATA_URL_RE = /^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,(.+)$/i;

function isImageAttachment(attachment: {
  name: string;
  type?: string;
  mimeType?: string;
  base64Data?: string;
}): boolean {
  if (attachment.base64Data) return true;
  const mime = (attachment.mimeType || attachment.type || "").toLowerCase().split(";")[0].trim();
  return mime.startsWith("image/") || IMAGE_EXTENSION_RE.test(attachment.name);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export interface HydrateEditedAttachmentsParams {
  attachments?: ReadonlyArray<Omit<ChatAttachmentFile, "id"> & { id?: string }>;
  conversationId?: string | null;
  messageId: string;
  userId?: string | null;
  isTemporaryChat?: boolean;
  isDraftConversation?: boolean;
  fetcher?: AttachmentByteFetcher;
}

/**
 * Hydrates image bytes onto message attachments before the server deletes the
 * original message and unreferenced uploads during edit-and-resend. Strips
 * stale `storagePath` references so re-sending persists fresh uploads.
 */
export async function hydrateEditedMessageAttachments({
  attachments,
  conversationId,
  messageId,
  userId,
  isTemporaryChat = false,
  isDraftConversation = false,
  fetcher,
}: HydrateEditedAttachmentsParams): Promise<ChatAttachmentFile[] | undefined> {
  if (!attachments) return undefined;

  const canFetchPersisted =
    !isTemporaryChat &&
    Boolean(conversationId) &&
    !isDraftConversation &&
    Boolean(userId) &&
    Boolean(fetcher);

  return await Promise.all(
    attachments.map(async (attachment, index): Promise<ChatAttachmentFile> => {
      const { storagePath: _droppedStoragePath, ...rest } = attachment;
      const base: ChatAttachmentFile = {
        ...rest,
        id: attachment.id || `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      };

      if (!isImageAttachment(base) || base.base64Data) {
        return base;
      }

      if (base.previewUrl?.startsWith("data:")) {
        const match = DATA_URL_RE.exec(base.previewUrl);
        if (match) {
          const mimeType = base.mimeType || match[1] || base.type || "image/jpeg";
          return {
            ...base,
            mimeType,
            base64Data: match[2],
          };
        }
      }

      if (!canFetchPersisted || !conversationId || !userId || !fetcher) {
        return base;
      }

      try {
        const response = await fetcher(
          `/api/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/attachments/${index}`,
          {},
          userId
        );
        if (!response.ok) return base;
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength === 0) return base;
        const headerMime = response.headers.get("content-type")?.split(";")[0]?.trim();
        const mimeType = base.mimeType || headerMime || base.type || "image/jpeg";
        const base64Data = arrayBufferToBase64(buffer);
        const previewUrl =
          base.previewUrl && !base.previewUrl.startsWith("/api/")
            ? base.previewUrl
            : `data:${mimeType};base64,${base64Data}`;
        return {
          ...base,
          mimeType,
          base64Data,
          previewUrl,
        };
      } catch {
        return base;
      }
    })
  );
}
