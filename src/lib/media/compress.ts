/**
 * Reduce fotos en el navegador antes de subirlas (máx. 2000 px, WebP).
 * Una foto de celular de 6 MB queda en ~300–600 KB: la invitación carga rápido en 4G.
 */
export async function compressImage(file: File, maxSide = 2000, quality = 0.85): Promise<Blob> {
  // Si el navegador no puede decodificarla (p. ej. HEIC en Chrome) o tarda demasiado, se sube el original.
  try {
    return await Promise.race([
      compress(file, maxSide, quality),
      new Promise<Blob>((resolve) => setTimeout(() => resolve(file), 8000)),
    ]);
  } catch {
    return file;
  }
}

async function compress(file: File, maxSide: number, quality: number): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", quality));
  return blob && blob.size < file.size ? blob : file;
}
