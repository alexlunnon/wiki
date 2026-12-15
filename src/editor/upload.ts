const MAX_DIM = 2560;
const TARGET_BYTES = 4 * 1024 * 1024;

/** Shrink very large photos in the browser so uploads stay fast and small. */
async function prepare(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  if (file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    for (const q of [0.88, 0.8, 0.7, 0.6]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", q));
      if (blob && blob.size < TARGET_BYTES) {
        return new File([blob], file.name.replace(/\.\w+$/, ".webp"), { type: "image/webp" });
      }
    }
  } catch {}
  return file;
}

export async function uploadImage(pageId: string, file: File): Promise<string> {
  const prepared = await prepare(file);
  const body = new FormData();
  body.append("file", prepared);
  const res = await fetch(`/api/pages/${pageId}/files`, { method: "POST", body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Upload failed");
  return json.url as string;
}

export function pickFile(accept = "image/*"): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}
