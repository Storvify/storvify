import { BadRequestException } from '@nestjs/common';
import { AudioMimeTypeSchema, type AudioMimeType } from '@storvify/shared';

/**
 * Lyden fra en request, hvor lyden er selve body'en (express.raw i main.ts).
 * Content-Type kan have codecs med ("audio/webm;codecs=opus"). Afviser en
 * ukendt lydtype og en tom body.
 */
export function rawAudio(
  contentType: string | undefined,
  body: unknown,
): { mimeType: AudioMimeType; audio: Buffer } {
  const mimeType = AudioMimeTypeSchema.safeParse(contentType?.split(';')[0]?.trim());
  if (!mimeType.success) throw new BadRequestException('Unsupported audio type');
  if (!Buffer.isBuffer(body) || body.length === 0) {
    throw new BadRequestException('Missing audio');
  }
  return { mimeType: mimeType.data, audio: body };
}
