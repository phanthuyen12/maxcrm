/**
 * Zalo (zca-js) chỉ nhận `attachments` là đường dẫn tệp có phần mở rộng thuộc nhóm
 * ảnh phổ biến — sai đuôi tệp là cả lần gửi hỏng. Trình duyệt/điện thoại có thể gửi
 * `IMG_1234.JPEG`, ảnh HEIC đổi tên, hoặc tệp không có đuôi, nên đuôi chuẩn được
 * quyết định từ MIME (và nội dung thật) chứ không tin vào tên tệp.
 */
const IMAGE_MIME = /^image\/(jpeg|jpg|pjpeg|png|webp|gif|bmp)$/;
// zca-js chỉ nhận `.jpg`/`.png`/`.gif`/`.webp`/`.bmp`; `.jpeg` bị coi là tệp lạ nên phải đổi tên.
const ZALO_IMAGE_EXTENSION = /\.(jpg|png|gif|webp|bmp)$/i;
const IMAGE_NAME = /\.(jpe?g|pjpeg|png|webp|gif|bmp)$/i;

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/bmp': '.bmp',
};

/** Đoán MIME từ vài byte đầu khi trình duyệt không gửi hoặc gửi sai `Content-Type`. */
function sniffImageMime(head?: Buffer): string | null {
  if (!head || head.length < 12) return null;
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'image/jpeg';
  if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (head.subarray(0, 4).toString('latin1') === 'GIF8') return 'image/gif';
  if (head.subarray(0, 4).toString('latin1') === 'RIFF' && head.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (head[0] === 0x42 && head[1] === 0x4d) return 'image/bmp';
  return null;
}

/** MIME ảnh cuối cùng của tệp tải lên (ưu tiên nội dung thật) hoặc null nếu không phải ảnh hỗ trợ. */
export function resolveImageMime(mimetype: string | undefined, head?: Buffer): string | null {
  const sniffed = sniffImageMime(head);
  if (sniffed) return sniffed;
  // HEIC/HEIF (ảnh iPhone) và định dạng lạ: zca-js không gửi được nên từ chối ngay từ lúc tải.
  if (head && head.length >= 12) return null;
  const declared = (mimetype ?? '').toLowerCase().split(';')[0].trim();
  if (!IMAGE_MIME.test(declared)) return null;
  return declared.replace(/^image\/(pjpeg|jpg)$/, 'image/jpeg');
}

/** Đuôi tệp chuẩn trên đĩa, dùng đúng MIME nên Zalo luôn đọc được ảnh. */
export function imageExtension(mime: string) {
  const normalized = mime.toLowerCase().replace('image/jpg', 'image/jpeg').replace('image/pjpeg', 'image/jpeg');
  return EXTENSION_BY_MIME[normalized] ?? '.jpg';
}

/** Tên hiển thị: giữ tên gốc (chuẩn hoá NFC để không lỗi dấu tiếng Việt) nhưng ép đúng đuôi ảnh. */
export function displayImageName(originalName: string | undefined, index: number, mime: string) {
  const normalized = (originalName ?? '').normalize('NFC').trim();
  const base = normalized.replace(/\.[^./\\]*$/, '').slice(0, 120) || `Ảnh ${index + 1}`;
  return `${base}${imageExtension(mime)}`;
}

/** URL `/uploads/...` đã có đuôi ảnh mà Zalo nhận được hay chưa. */
export function hasSendableImageExtension(url: string) {
  return ZALO_IMAGE_EXTENSION.test(url.trim());
}

/** Đuôi tệp của URL có phải ảnh hay không (dùng để quyết định có cần sửa tên không). */
export function hasImageExtension(url: string) {
  return IMAGE_NAME.test(url.trim());
}
