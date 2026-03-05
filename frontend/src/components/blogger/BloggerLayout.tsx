import { Outlet, useLocation } from "react-router-dom";
import { BloggerSidebar } from "./BloggerSidebar";
import { BloggerHeader } from "./BloggerHeader";
import { useState, useEffect } from "react";

export const BloggerLayout = () => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const location = useLocation();

    useEffect(() => {
        setSidebarOpen(false);
    }, [location.pathname]);

    return (
        <div className="flex h-screen overflow-hidden bg-gradient-to-br from-background via-background to-violet-500/5 text-foreground">
            <BloggerSidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

            <div className="relative flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
                <BloggerHeader sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

                <main className="mx-auto max-w-screen-2xl p-4 md:p-5 lg:p-6 2xl:p-8 w-full min-h-screen">
                    <div className="animate-fade-in">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
};
