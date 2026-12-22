import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Note, Spinner } from "@/components/common/ui";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import { useNewOrderAlert } from "@/components/layout/useNewOrderAlert";
import { DataProvider, useLive } from "@/context/DataContext";

export default function DashboardLayout() {
  return <DataProvider><Shell /></DataProvider>;
}

function Shell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { loading, scope, failed } = useLive();
  useNewOrderAlert();

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#FAFAFB]">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="stylish-scrollbar flex min-w-0 flex-1 flex-col overflow-y-auto">
        <Header onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="flex-1 space-y-5 p-4 sm:p-6 lg:p-8">
          {!loading && scope && !scope.assigned && (
            <Note title="No area is assigned to you yet">Orders and shops will show here once a senior admin gives you an area.</Note>
          )}
          {failed.length > 0 && (
            <Note tone="rose" title="Some data could not be loaded">
              The numbers below may be incomplete ({failed.join(", ")}). Check the internet and reload the page.
            </Note>
          )}
          {loading ? <Spinner /> : <Outlet />}
        </main>
      </div>
    </div>
  );
}
