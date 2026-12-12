import sharp from "sharp";

const maxBytes = 200_000;

export async function compressCover(source: Buffer) {
  const input = sharp(source, { limitInputPixels: 50_000_000 });
  const meta = await input.metadata();
  if (!["jpeg", "png", "webp"].includes(meta.format)) throw Error("Unsupported photo");

  // Decode once and retry from uncompressed pixels to avoid cumulative quality loss.
  const { data, info } = await input
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const raw = { width: info.width, height: info.height, channels: info.channels };
  for (const [size, quality] of [
    [1600, 84],
    [1600, 74],
    [1280, 72],
    [1024, 70],
    [800, 66],
    [600, 62],
    [400, 60],
    [240, 58],
  ]) {
    const webp = await sharp(data, { raw })
      .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
      .webp({ quality, alphaQuality: 80 })
      .toBuffer();
    if (webp.length <= maxBytes) return webp;
  }
  throw Error("Unable to fit cover within storage limit");
}
