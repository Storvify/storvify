import { Injectable } from '@nestjs/common';
import { SOCIAL_MEDIA_BUCKET } from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { ENV } from 'varlock/env';

/**
 * Bucket'en med medierne til vores opslag. Admin uploader direkte til Storage
 * med en signeret upload-URL, så store videoer ikke går gennem api'en.
 * Egen klasse, så testene kan bruge en falsk.
 */
@Injectable()
export class SocialStorage {
  private readonly bucket = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(SOCIAL_MEDIA_BUCKET);

  async signedUpload(path: string): Promise<{ token: string; publicUrl: string }> {
    const { data, error } = await this.bucket.createSignedUploadUrl(path);
    if (error || !data) throw new Error(`Signeret upload fejlede: ${error?.message ?? 'ingen data'}`);
    return { token: data.token, publicUrl: this.bucket.getPublicUrl(path).data.publicUrl };
  }
}
