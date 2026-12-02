'use client';

import { useRouter } from 'next/navigation';
import { usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, LogOut, Palette, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCurrentUser } from '@/hooks/use-current-user';
import { api } from '@/lib/api';
import { cn, initials } from '@/lib/utils';
import { MobileNav } from './mobile-nav';
import { useNotifications, useMarkAllNotificationsRead, useMarkNotificationRead } from '@/hooks/use-notifications';
import { formatRelativeTime } from '@/lib/utils';
import { useAvatarColor } from '@/hooks/use-avatar-color';
import { AVATAR_COLORS, ROLE_LABEL } from '@/lib/avatar-colors';

/**
 * Thanh trên cùng nằm ngoài vùng cuộn của trang (khung dashboard dùng `h-screen` và
 * chỉ phần nội dung cuộn) nên nền phải đặc và có z-index — nếu để trong suốt/hẹp
 * thì nội dung dài cuộn lên đè chồng lên menu và vỡ bố cục.
 */
export function Topbar({ title }: { title: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  const { data: notifications = [] } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const unreadNotifications = notifications.filter((notification) => !notification.isRead).length;
  const avatar = useAvatarColor();
  const canChangeColor = user?.role === 'ADMIN' || user?.role === 'MANAGER';
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const onState = (event: Event) => setCollapsed((event as CustomEvent<boolean>).detail);
    window.addEventListener('crm:sidebar-state', onState);
    setCollapsed(pathname.startsWith('/inbox') && window.innerWidth < 1024);
    return () => window.removeEventListener('crm:sidebar-state', onState);
  }, [pathname]);
  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    window.dispatchEvent(new CustomEvent('crm:sidebar', { detail: next }));
  };

  const handleLogout = async () => {
    await api.post('/auth/logout');
    queryClient.clear();
    toast.success('Đã đăng xuất');
    router.push('/login');
    router.refresh();
  };

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center gap-2 border-b bg-card px-3 sm:px-4 md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <MobileNav />
        <button type="button" onClick={toggleSidebar} className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground md:flex" aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'} title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}>
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <p className="truncate text-sm font-medium text-muted-foreground" title={title}>{title}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Thông báo" className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground">
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-semibold text-white">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-[min(70vh,480px)] w-[min(360px,calc(100vw-24px))] overflow-y-auto">
            <div className="flex items-center justify-between px-2 py-1.5">
              <DropdownMenuLabel className="p-0">Thông báo</DropdownMenuLabel>
              {unreadNotifications > 0 && <button type="button" className="text-xs text-primary hover:underline" onClick={() => markAllRead.mutate()}>Đánh dấu đã đọc</button>}
            </div>
            <DropdownMenuSeparator />
            {notifications.length === 0 ? <p className="px-2 py-5 text-center text-xs text-muted-foreground">Chưa có thông báo</p> : notifications.map((notification) => (
              <DropdownMenuItem key={notification.id} className="block cursor-pointer whitespace-normal py-2.5" onSelect={() => { if (!notification.isRead) markRead.mutate(notification.id); router.push(`/inbox?conversationId=${encodeURIComponent(notification.conversation.id)}`); }}>
                <span className="flex items-start gap-2">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.isRead ? 'bg-transparent' : 'bg-primary'}`} />
                  <span className="min-w-0 flex-1"><span className="block text-xs font-medium">{notification.title}</span><span className="mt-0.5 block line-clamp-2 text-xs text-muted-foreground">{notification.content}</span><span className="mt-1 block text-[10px] text-muted-foreground">{formatRelativeTime(notification.createdAt)}</span></span>
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="flex items-center gap-2 rounded-md p-1.5 hover:bg-accent">
              <Avatar className={cn('h-8 w-8 shrink-0', AVATAR_COLORS[avatar.color])}>
                <AvatarFallback className={cn('font-semibold', AVATAR_COLORS[avatar.color])}>{user ? initials(user.name) : '?'}</AvatarFallback>
              </Avatar>
              <div className="hidden text-left text-sm sm:block">
                <div className="max-w-40 truncate font-medium leading-none" title={user?.name}>{user?.name ?? 'Đang tải...'}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {user ? ROLE_LABEL[user.role] : ''}
                </div>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="truncate">{user?.email}</DropdownMenuLabel>
            {canChangeColor && <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="cursor-pointer">
                <Link href="/settings?tab=appearance"><Palette className="h-4 w-4" /> Đổi màu hiển thị</Link>
              </DropdownMenuItem>
            </>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive">
              <LogOut className="h-4 w-4" /> Đăng xuất
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
