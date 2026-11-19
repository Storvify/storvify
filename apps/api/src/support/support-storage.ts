import { Injectable } from '@nestjs/common';
import { SUPPORT_ATTACHMENT_BUCKET } from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { ENV } from 'varlock/env';

/** Så længe en signeret URL til en vedhæftning virker. */
const SIGNED_URL_SECONDS = 60;

/**
 * Bucket'en med kundernes vedhæftninger. Den hemmelige nøgle, fordi bucket'en
 * er privat og uden policies. Egen klasse, så testene kan bruge en falsk.
 */
@Injectable()
export class SupportStorage {
  private readonly bucket = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(SUPPORT_ATTACHMENT_BUCKET);

  async upload(path: string, file: Buffer, mimeType: string): Promise<void> {
    const { error } = await this.bucket.upload(path, file, { contentType: mimeType });
    if (error) throw new Error(`Upload af vedhæftning fejlede: ${error.message}`);
  }

  async download(path: string): Promise<Buffer> {
    const { data, error } = await this.bucket.download(path);
    if (error || !data) throw new Error(`Hentning af vedhæftning fejlede: ${error?.message ?? 'ingen data'}`);
    return Buffer.from(await data.arrayBuffer());
  }

  async signedUrl(path: string): Promise<string> {
    const { data, error } = await this.bucket.createSignedUrl(path, SIGNED_URL_SECONDS);
    if (error || !data) throw new Error(`Signeret URL fejlede: ${error?.message ?? 'ingen data'}`);
    return data.signedUrl;
  }
}
