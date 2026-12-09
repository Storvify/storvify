import { Inject, Injectable } from '@nestjs/common';
import { SOCIAL_MEDIA_BUCKET } from '@storvify/shared';
import { SUPABASE, type Supabase } from '../db/db.module';

/**
 * Bucket'en med medierne til vores opslag. Admin uploader direkte til Storage
 * med en signeret upload-URL, så store videoer ikke går gennem api'en.
 * Egen klasse, så testene kan bruge en falsk.
 */
@Injectable()
export class SocialStorage {
  constructor(@Inject(SUPABASE) private readonly supabase: Supabase) {}

  private get bucket() {
    return this.supabase.storage.from(SOCIAL_MEDIA_BUCKET);
  }

  async signedUpload(path: string): Promise<{ token: string; publicUrl: string }> {
    const { data, error } = await this.bucket.createSignedUploadUrl(path);
    if (error || !data) throw new Error(`Signeret upload fejlede: ${error?.message ?? 'ingen data'}`);
    return { token: data.token, publicUrl: this.bucket.getPublicUrl(path).data.publicUrl };
  }

  publicUrl(path: string): string {
    return this.bucket.getPublicUrl(path).data.publicUrl;
  }

  async remove(path: string): Promise<void> {
    const { error } = await this.bucket.remove([path]);
    if (error) throw new Error(`Sletning fejlede: ${error.message}`);
  }
}
