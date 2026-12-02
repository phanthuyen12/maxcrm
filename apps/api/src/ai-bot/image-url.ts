/**
 * Chuyển link chia sẻ Google Drive (file/folder dạng `.../view?usp=sharing`) sang link tải
 * trực tiếp mà Telegram/Facebook tự tải được. Google Drive còn chặn bằng trang cảnh báo
 * "không quét được virus" với tệp lớn — hàm này chỉ chuẩn hoá URL, còn việc kiểm tra tệp
 * thật nằm ở endpoint /api/ai-bot/images/probe.
 */
export function normalizeImageUrl(raw: string): string {
  const url = raw.trim();
  const driveFile = /drive\.google\.com\/file\/d\/([\w-]{10,})/.exec(url);
  if (driveFile) return `https://drive.google.com/uc?export=download&id=${driveFile[1]}`;
  const driveOpen = /drive\.google\.com\/open\?id=([\w-]{10,})/.exec(url);
  if (driveOpen) return `https://drive.google.com/uc?export=download&id=${driveOpen[1]}`;
  const driveUc = /drive\.google\.com\/uc\?(?:.*&)?id=([\w-]{10,})/.exec(url);
  if (driveUc) return `https://drive.google.com/uc?export=download&id=${driveUc[1]}`;
  return url;
}

const PROBE_TIMEOUT_MS = 15000;

/**
 * Kiểm tra link ảnh có thật sự tải được không (Telegram tải hộ, không cần server tải).
 * Link Google Drive được chuẩn hoá sang /uc?export=download trước. Với tệp lớn Drive trả
 * trang HTML cảnh báo quét virus thay vì ảnh — khi đó ta lấy token xác nhận trong cookie
 * và kiểm tra lại để báo rõ cho admin.
 */
export async function probeImageUrl(raw: string): Promise<{
  url: string;
  ok: boolean;
  contentType: string | null;
  size: number | null;
  status: number | null;
  error?: string;
}> {
  const url = normalizeImageUrl(raw);
  try {
    let res = await fetch(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    let contentType = res.headers.get('content-type');
    if (contentType?.startsWith('text/html')) {
      const html = await res.text();
      const confirm = /confirm=([\w-]+)/.exec(html)?.[1];
      const uuid = /uuid=([\w-]+)/.exec(html)?.[1];
      if (confirm && uuid) {
        res = await fetch(`${url}&confirm=${confirm}&uuid=${uuid}`, {
          redirect: 'follow',
          signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
        });
        contentType = res.headers.get('content-type');
      }
    }
    const isImage = Boolean(contentType?.startsWith('image/'));
    const size = Number(res.headers.get('content-length')) || null;
    return {
      url,
      ok: res.ok && isImage,
      contentType,
      size,
      status: res.status,
      ...(res.ok && !isImage
        ? { error: 'Link không trả về ảnh (có thể là trang HTML, tệp PDF hoặc Drive đang chặn tải)' }
        : {}),
    };
  } catch (error) {
    return { url, ok: false, contentType: null, size: null, status: null, error: (error as Error).message };
  }
}
