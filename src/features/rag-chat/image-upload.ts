"use client";

export interface PreparedChatImage {
  base64: string;
  mimeType: string;
  previewUrl: string;
}

const MAX_DIMENSION = 1024;
const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024;

/**
 * Chuẩn hóa & nén ảnh người dùng chọn/dán về kích thước tối đa 1024px (JPEG)
 * để tiết kiệm băng thông và số token Gemini Vision.
 */
export async function prepareChatImageAttachment(file: File): Promise<PreparedChatImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Vui lòng chỉ chọn tệp hình ảnh (JPG, PNG, WEBP).");
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error("Ảnh quá lớn (tối đa 10MB).");
  }

  const rawDataUrl = await readFileAsDataUrl(file);

  try {
    const img = await loadHtmlImage(rawDataUrl);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || MAX_DIMENSION) * scale));
    const targetH = Math.max(1, Math.round((img.height || MAX_DIMENSION) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return extractBase64Parts(rawDataUrl, file.type);
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);
    const compressedUrl = canvas.toDataURL("image/jpeg", 0.85);
    return extractBase64Parts(compressedUrl, "image/jpeg");
  } catch {
    return extractBase64Parts(rawDataUrl, file.type);
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Không thể đọc tệp hình ảnh."));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không thể giải mã hình ảnh."));
    img.src = src;
  });
}

function extractBase64Parts(dataUrl: string, fallbackMime: string): PreparedChatImage {
  const commaIdx = dataUrl.indexOf(",");
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const headerMatch = /^data:([^;]+);base64,/.exec(dataUrl);
  const mimeType = headerMatch ? headerMatch[1] : fallbackMime || "image/jpeg";
  return {
    base64,
    mimeType,
    previewUrl: dataUrl,
  };
}
