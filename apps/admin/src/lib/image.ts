// Billeder, Instagram ikke tager. De laves om til JPEG i browseren før upload.
export const CONVERT_TO_JPEG = ['image/png', 'image/webp'];

/**
 * Tegner billedet på hvid baggrund (PNG kan være gennemsigtig) og gemmer det som JPEG.
 * Med maxSide skaleres det ned, så den længste side højst er så mange px.
 */
export async function toJpeg(file: File, maxSide = Infinity, quality = 0.9): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2d context');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No JPEG'))), 'image/jpeg', quality),
  );
}
