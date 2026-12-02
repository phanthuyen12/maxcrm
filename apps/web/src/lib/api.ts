export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const total = timeoutOf(options) ?? (isFormData ? 120000 : 20000);
  // Dấu thời gian để chặn cache: API ghi ngay trên dữ liệu vừa thay đổi, nếu trình duyệt
  // (hoặc proxy) trả bản cũ thì trang trông như "không cập nhật được / tải mãi".
  const url = `/api${path}${path.includes('?') ? '&' : '?'}_=${Date.now()}`;
  const send = () => fetch(url, {
    ...options,
    signal: undefined,
    cache: 'no-store',
    headers: isFormData
      ? options.headers
      : { 'Content-Type': 'application/json', ...options.headers },
    credentials: 'include',
  });
  let res: Response;
  const startedAt = Date.now();
  try {
    res = await withTimeout(send(), total);
    // 502/503 từ Next.js (`Failed to proxy … ECONNREFUSED`) khi API đang khởi động lại
    // (deploy) — thử lại thay vì báo lỗi cho người dùng. Tệp tải lên (FormData) là luồng
    // một chiều: đã đọc xong thì không phát lại được, nên không thử lại.
    for (const delay of isFormData ? [] : [800, 2000]) {
      if (res.status !== 502 && res.status !== 503 && res.status !== 504) break;
      const remaining = total - (Date.now() - startedAt);
      if (remaining < delay + 1000) break;
      await new Promise((resolve) => setTimeout(resolve, delay));
      res = await withTimeout(send(), remaining);
    }
  } catch (cause) {
    // Mất mạng hoặc quá hạn chờ: nếu để lỗi gốc thì UI chỉ hiện "signal is aborted without reason".
    if (cause instanceof DOMException && (cause.name === 'TimeoutError' || cause.name === 'AbortError')) {
      throw new ApiError('Máy chủ phản hồi quá lâu, vui lòng thử lại', 408);
    }
    throw new ApiError(cause instanceof Error && cause.message ? `Không kết nối được máy chủ: ${cause.message}` : 'Không kết nối được máy chủ', 0);
  }

  if (!res.ok) {
    let message = res.status === 502 || res.status === 503 || res.status === 504
      ? 'Máy chủ đang khởi động lại, vui lòng thử lại sau ít giây'
      : `Lỗi ${res.status}`;
    try {
      const body = await res.json();
      message = body.message ?? message;
    } catch {
      // ignore
    }
    throw new ApiError(message, res.status);
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res.text() as unknown as T;
}

/**
 * Một số lệnh phải gọi sang Zalo (tải danh sách nhóm, gửi tin) nên cần hạn chờ dài hơn
 * 20 giây mặc định. Hạn chờ được đính kèm theo `RequestInit` để `request()` tự canh giờ.
 */
const TIMEOUT_KEY = '__timeoutMs';
type TimedInit = RequestInit & { [TIMEOUT_KEY]?: number };

const timeoutOf = (options: RequestInit) => (options as TimedInit)[TIMEOUT_KEY];
const slow = (timeoutMs: number): RequestInit => ({ [TIMEOUT_KEY]: timeoutMs } as TimedInit);

/** `fetch` kèm hạn chờ tính trên đồng hồ trình duyệt (không dùng `AbortSignal.timeout` để giữ đúng base URL). */
async function withTimeout(promise: Promise<Response>, timeoutMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new DOMException('Hết thời gian chờ', 'TimeoutError')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * URL hiển thị của tệp đã tải lên. API trả `/uploads/...` nhưng trên web path đó là
 * route của Next.js (bị middleware chặn về /login) — tệp thật được phục vụ dưới
 * `/api/uploads/...`, đúng đích mà rewrite `/api/*` chuyển sang API.
 */
export function fileUrl(url: string) {
  return url.startsWith('/uploads/') ? `/api${url}` : url;
}

export const api = {
  get: <T>(path: string, options?: RequestInit) => request<T>(path, options),
  post: <T>(path: string, body?: unknown, options?: RequestInit) =>
    request<T>(path, {
      ...options,
      method: 'POST',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown, options?: RequestInit) =>
    request<T>(path, { ...options, method: 'PATCH', body: body !== undefined ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body?: unknown, options?: RequestInit) =>
    request<T>(path, { ...options, method: 'PUT', body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string, options?: RequestInit) => request<T>(path, { ...options, method: 'DELETE' }),
  slow,
};
