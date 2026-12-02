export const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Quản trị viên',
  MANAGER: 'Quản lý',
  AGENT: 'Nhân viên',
  CHAT: 'Chat',
};

/**
 * Màu avatar người dùng tự chọn. Màu được lưu trên máy này (localStorage) thay vì theo
 * tài khoản để mỗi người dùng mỗi trình duyệt thấy màu khác nhau.
 */
export const AVATAR_COLORS = {
  default: 'bg-primary/10 text-primary',
  teal: 'bg-teal-100 text-teal-700',
  sky: 'bg-sky-100 text-sky-700',
  indigo: 'bg-indigo-100 text-indigo-700',
  violet: 'bg-violet-100 text-violet-700',
  fuchsia: 'bg-fuchsia-100 text-fuchsia-700',
  rose: 'bg-rose-100 text-rose-700',
  orange: 'bg-orange-100 text-orange-700',
  amber: 'bg-amber-100 text-amber-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  slate: 'bg-slate-200 text-slate-700',
} as const;

export type AvatarColor = keyof typeof AVATAR_COLORS;

export const AVATAR_COLOR_OPTIONS: Array<{ value: AvatarColor; label: string; swatch: string }> = [
  { value: 'default', label: 'Xanh thương hiệu', swatch: 'bg-primary' },
  { value: 'teal', label: 'Xanh ngọc', swatch: 'bg-teal-500' },
  { value: 'emerald', label: 'Xanh lá', swatch: 'bg-emerald-500' },
  { value: 'sky', label: 'Xanh biển', swatch: 'bg-sky-500' },
  { value: 'indigo', label: 'Chàm', swatch: 'bg-indigo-500' },
  { value: 'violet', label: 'Tím', swatch: 'bg-violet-500' },
  { value: 'fuchsia', label: 'Tím hồng', swatch: 'bg-fuchsia-500' },
  { value: 'rose', label: 'Hồng', swatch: 'bg-rose-500' },
  { value: 'orange', label: 'Cam', swatch: 'bg-orange-500' },
  { value: 'amber', label: 'Vàng', swatch: 'bg-amber-500' },
  { value: 'slate', label: 'Xám', swatch: 'bg-slate-500' },
];

export function isAvatarColor(value: unknown): value is AvatarColor {
  return typeof value === 'string' && value in AVATAR_COLORS;
}
