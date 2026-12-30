import sharp from "sharp";

// Keep the thumbnail small enough to include in the existing profile JSON.
export async function compressLogo(file: File) {
  if (!file.size || file.size > 5_000_000) throw Error("Invalid logo size");
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25_000_000 });
  const { format } = await image.metadata();
  if (!["jpeg", "png", "webp"].includes(format)) throw Error("Unsupported logo");
  for (const size of [144, 96, 64]) {
    const bytes = await image
      .clone()
      .rotate()
      // Wide logos are shown up to twice as wide as they are tall.
      .resize(size * 2, size, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();
    if (bytes.length <= 8192) return "data:image/webp;base64," + bytes.toString("base64");
  }
  throw Error("Logo too complex");
}
