/** Phones take photos far bigger than an offer shows, so they are made smaller before sending. */
const longest = 2000;
const biggest = 50 * 1024 * 1024;
export const tooBig = (file: { size: number }) => !file.size || file.size > biggest;

/** The size to draw a photo at, keeping its shape. */
export function fit(width: number, height: number, most = longest) {
  const scale = Math.min(1, most / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))] as const;
}

/** A smaller JPG of a photo, in any format this browser can open. Fails if it can't. */
export async function shrinkPhoto(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const [width, height] = fit(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const pen = canvas.getContext("2d");
    if (!pen) throw Error("No canvas");
    // See-through parts of a PNG would turn black.
    pen.fillStyle = "white";
    pen.fillRect(0, 0, width, height);
    pen.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88));
    if (!blob) throw Error("Photo not made");
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The photo of an unfinished offer. Text drafts live in localStorage, which is too small for it.
function store<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((done, fail) => {
    const opening = indexedDB.open("ayaale-drafts", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("photos");
    opening.onerror = () => fail(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const task = db.transaction("photos", mode);
      const request = work(task.objectStore("photos"));
      task.oncomplete = () => {
        db.close();
        done(request.result);
      };
      task.onerror = task.onabort = () => {
        db.close();
        fail(task.error);
      };
    };
  });
}
/** Says whether the browser could keep it. */
export const keepPhoto = (account: string, file: File) =>
  store("readwrite", (s) => s.put(file, account)).then(
    () => true,
    () => false,
  );
export const keptPhoto = (account: string): Promise<File | null> =>
  store("readonly", (s) => s.get(account)).then(
    (file) => (file instanceof File ? file : null),
    () => null,
  );
const ignore = () => {};
export const forgetPhoto = (account: string) =>
  store("readwrite", (s) => s.delete(account)).then(ignore, ignore);
/** Every account's, for when one has been deleted. */
export const forgetPhotos = () => store("readwrite", (s) => s.clear()).then(ignore, ignore);
