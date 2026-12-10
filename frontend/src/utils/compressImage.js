// Comprime e redimensiona fotos grandes do celular/câmera antes do envio
// (máx. 1600px no maior lado, qualidade 0.82) para upload rápido e economia no Cloudflare KV.

export async function compressImageFile(file, maxDimension = 1600, quality = 0.82) {
  if (!file || !file.type?.startsWith("image/") || file.type === "image/gif") {
    return file;
  }
  // Arquivos já leves (< 350 KB) não precisam de recompressão
  if (file.size <= 350 * 1024) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    URL.revokeObjectURL(objectUrl);

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, width, height);

    const outputType = "image/jpeg";
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, outputType, quality)
    );
    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.jpg`, { type: outputType });
  } catch {
    return file;
  }
}
