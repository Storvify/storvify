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

  /** Filens sti i bucket'en ud fra dens offentlige URL. null, hvis URL'en ikke er derfra. */
  pathOf(url: string): string | null {
    const base = this.publicUrl('');
    return url.startsWith(base) && url.length > base.length ? decodeURIComponent(url.slice(base.length)) : null;
  }

  async removeMany(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    const { error } = await this.bucket.remove(paths);
    if (error) throw new Error(`Sletning fejlede: ${error.message}`);
  }

  async remove(path: string): Promise<void> {
    const { error } = await this.bucket.remove([path]);
    if (error) throw new Error(`Sletning fejlede: ${error.message}`);
  }
}
