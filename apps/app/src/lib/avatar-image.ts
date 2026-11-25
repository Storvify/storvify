import { AVATAR_SIZE } from '@storvify/shared';

// Skærer billedet til en firkant fra midten og skalerer det til AVATAR_SIZE som
// JPEG, før det sendes. Så er filen lille, uanset hvad telefonen har taget, og
// api'en skal kun kende én type. Kaster, hvis browseren ikke kan læse billedet.
export async function squareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2d context');
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No JPEG'))), 'image/jpeg', 0.85),
  );
}
