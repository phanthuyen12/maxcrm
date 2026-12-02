import { Sidebar } from '@/components/layout/sidebar';
import { RealtimeSync } from '@/components/layout/realtime-sync';
import { DashboardAuthGuard } from '@/components/layout/dashboard-auth-guard';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardAuthGuard>
    <div className="fixed inset-0 flex min-h-0 overflow-hidden bg-background">
      <RealtimeSync />
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background md:ml-[224px]">{children}</div>
    </div>
    </DashboardAuthGuard>
  );
}
