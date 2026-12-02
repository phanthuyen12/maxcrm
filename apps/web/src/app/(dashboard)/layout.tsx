import { Sidebar } from '@/components/layout/sidebar';
import { RealtimeSync } from '@/components/layout/realtime-sync';
import { DashboardAuthGuard } from '@/components/layout/dashboard-auth-guard';

/**
 * Khung dashboard cao đúng một màn hình (100% của html/body đã đặt `height:100%`). Phần
 * nội dung là cột flex có `min-h-0` để mỗi trang tự cuộn bên trong `<main>` — nhờ vậy
 * thanh trên cùng và menu trái đứng yên khi cuộn và không bị nội dung dài đè lên.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardAuthGuard>
    <div className="flex h-full overflow-hidden bg-background">
      <RealtimeSync />
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">{children}</div>
    </div>
    </DashboardAuthGuard>
  );
}
