// Achica la foto del vaso antes de guardarla: el lado mayor a 1080 px, en JPEG.
// imageOrientation "from-image" endereza las fotos del iPhone que vienen de lado.

/** @returns {Promise<Blob>} */
export async function achicaFoto(file, ladoMax = 1080, calidad = 0.82) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const escala = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return new Promise((ok, falla) => canvas.toBlob((b) => (b ? ok(b) : falla(new Error("No se pudo achicar la foto"))), "image/jpeg", calidad));
}
