'use client';

import { useSyncExternalStore } from 'react';
import { isAvatarColor, type AvatarColor } from '@/lib/avatar-colors';

const STORAGE_KEY = 'crm:avatar-color';
const EVENT = 'crm:avatar-color';

function read(): AvatarColor {
  if (typeof window === 'undefined') return 'default';
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isAvatarColor(value) ? value : 'default';
  } catch {
    return 'default';
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

/** Màu avatar đã lưu trên máy — đồng bộ tức thì giữa topbar và trang Cài đặt. */
export function useAvatarColor() {
  const color = useSyncExternalStore(subscribe, read, () => 'default' as AvatarColor);
  return {
    color,
    /** Lưu lại; màu không hợp lệ (hoặc 'default') thì xoá để về màu gốc. */
    setColor(next: AvatarColor) {
      try {
        if (next === 'default') window.localStorage.removeItem(STORAGE_KEY);
        else window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // localStorage bị chặn (chế độ riêng tư) — chỉ đổi trong phiên hiện tại.
      }
      window.dispatchEvent(new Event(EVENT));
    },
  };
}
