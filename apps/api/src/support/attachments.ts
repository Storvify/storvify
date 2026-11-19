import { BadRequestException, PayloadTooLargeException, UnsupportedMediaTypeException } from '@nestjs/common';
import { supportAttachments, type Db } from '@storvify/db';
import { SUPPORT_ATTACHMENT_MAX_BYTES, type SupportAttachment, type SupportAttachmentMime } from '@storvify/shared';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { SupportStorage } from './support-storage';

// Vedhæftninger i en sag, fra kunden i appen eller fra os i admin. Reglerne er
// de samme begge veje; kun hvilke filtyper der må sendes, er forskelligt.

export interface UploadedFile {
  name: string;
  mimeType: string;
  file: Buffer;
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Filnavnet står URL-encodet i X-File-Name, fordi headere kun må have ASCII. */
function decodeFileName(name: string | undefined): string {
  try {
    return decodeURIComponent(name ?? '');
  } catch {
    return '';
  }
}

/** Filen fra en upload-request (express.raw i main.ts). */
export function uploadedFile(contentType: string | undefined, fileName: string | undefined, body: unknown): UploadedFile {
  return {
    name: decodeFileName(fileName),
    mimeType: contentType?.split(';')[0]?.trim() ?? '',
    // En type, body-parseren ikke kender, giver ingen Buffer; servicen afviser typen.
    file: Buffer.isBuffer(body) ? body : Buffer.alloc(0),
  };
}

/**
 * Gemmer en fil til en besked, der er ved at blive skrevet. Filen uploades før
 * rækken, så rækken aldrig peger på en fil, der ikke findes. Indtil beskeden
 * sendes, er message_id null (retention-jobbet rydder op).
 */
export async function saveAttachment(
  db: Db,
  storage: SupportStorage,
  threadId: string,
  upload: UploadedFile,
  allowed: readonly SupportAttachmentMime[],
): Promise<SupportAttachment> {
  const mimeType = allowed.find((type) => type === upload.mimeType);
  if (!mimeType) throw new UnsupportedMediaTypeException();
  if (upload.file.length === 0) throw new BadRequestException('Empty file');
  if (upload.file.length > SUPPORT_ATTACHMENT_MAX_BYTES) throw new PayloadTooLargeException();
  const id = randomUUID();
  const storagePath = `${threadId}/${id}`;
  await storage.upload(storagePath, upload.file, mimeType);
  const name = upload.name.trim().slice(0, 200) || 'fil';
  const size = upload.file.length;
  await db.insert(supportAttachments).values({ id, threadId, name, mimeType, size, storagePath });
  return { id, name, mimeType, size };
}

/**
 * Hænger uploadede filer på en besked. Kun filer uploadet til samme tråd og
 * ikke sendt med en anden besked; ellers 400.
 */
export async function attachToMessage(
  tx: Db | Tx,
  threadId: string,
  messageId: string,
  ids: string[],
): Promise<{ id: string; name: string; storagePath: string }[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const attached = await tx
    .update(supportAttachments)
    .set({ messageId })
    .where(
      and(
        inArray(supportAttachments.id, unique),
        eq(supportAttachments.threadId, threadId),
        isNull(supportAttachments.messageId),
      ),
    )
    .returning({ id: supportAttachments.id, name: supportAttachments.name, storagePath: supportAttachments.storagePath });
  if (attached.length !== unique.length) throw new BadRequestException('Unknown attachment');
  return attached;
}
