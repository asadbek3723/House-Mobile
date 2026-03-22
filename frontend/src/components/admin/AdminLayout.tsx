import { Outlet, useLocation } from "react-router-dom";
import { AdminSidebar } from "./AdminSidebar";
import { AdminHeader } from "./AdminHeader";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export const AdminLayout = () => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const location = useLocation();
    const queryClient = useQueryClient();

    useEffect(() => {
        setSidebarOpen(false);
    }, [location.pathname]);

    // Supabase Realtime subscriptions for live admin updates
    useEffect(() => {
        const ordersChannel = supabase
            .channel("admin-orders-rt")
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, () => {
                queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
                queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
                toast.info("Yangi buyurtma kelib tushdi");
            })
            .subscribe();

        const refundsChannel = supabase
            .channel("admin-refunds-rt")
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "refunds" }, () => {
                queryClient.invalidateQueries({ queryKey: ["admin-refunds"] });
                toast.warning("Yangi qaytarish so'rovi");
            })
            .subscribe();

        const withdrawalsChannel = supabase
            .channel("admin-withdrawals-rt")
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "withdrawals" }, () => {
                queryClient.invalidateQueries({ queryKey: ["admin-withdrawals"] });
                toast.info("Yangi chiqarish so'rovi");
            })
            .subscribe();

        const campaignsChannel = supabase
            .channel("admin-campaigns-rt")
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "ad_campaigns" }, () => {
                queryClient.invalidateQueries({ queryKey: ["admin-ad-campaigns"] });
                toast.info("Yangi reklama kampaniyasi");
            })
            .subscribe();

        const applicationsChannel = supabase
            .channel("admin-applications-rt")
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "role_applications" }, () => {
                queryClient.invalidateQueries({ queryKey: ["admin-applications"] });
                toast.info("Yangi ariza kelib tushdi");
            })
            .subscribe();

        return () => {
            supabase.removeChannel(ordersChannel);
            supabase.removeChannel(refundsChannel);
            supabase.removeChannel(withdrawalsChannel);
            supabase.removeChannel(campaignsChannel);
            supabase.removeChannel(applicationsChannel);
        };
    }, [queryClient]);

    return (
        <div className="flex h-screen overflow-hidden bg-[#070d1a] text-slate-100" style={{ fontFamily: "'Inter', 'DM Sans', system-ui, sans-serif" }}>
            {/* Sidebar */}
            <AdminSidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

            {/* Main Content Area */}
            <div className="relative flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
                {/* Header */}
                <AdminHeader sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

                {/* Content */}
                <main className="flex-1 p-4 md:p-6 lg:p-7 w-full">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};
