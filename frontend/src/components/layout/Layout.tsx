import { Outlet, useLocation } from "react-router-dom";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { BottomNav } from "@/components/layout/BottomNav";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { motion, AnimatePresence } from "framer-motion";

import { useSidebarStore } from "@/store/sidebarStore";
import { useEffect, useRef } from "react";
import GlobalStoryViewer from "@/components/stories/GlobalStoryViewer";
import { AiChatBubble } from "@/components/ai-chat/AiChatBubble";
import { AiChatWindow } from "@/components/ai-chat/AiChatWindow";
import { useAiChatStore } from "@/store/aiChatStore";



export const Layout = () => {
    const location = useLocation();
    const isMobile = useIsMobile();
    const isReelsPage = location.pathname === "/reels";
    const { isCollapsed, setCollapsed } = useSidebarStore();
    const isAiChatOpen = useAiChatStore((s) => s.isOpen);
    const prevPathname = useRef(location.pathname);
    const locationRef = useRef(location.pathname);
    useEffect(() => { locationRef.current = location.pathname; }, [location.pathname]);

    // YouTube-style Adaptive Sidebar
    useEffect(() => {
        const handleResize = () => {
            const width = window.innerWidth;
            const sidebarStore = useSidebarStore.getState();
            const isPostDetail = locationRef.current.startsWith("/post/");

            if (isPostDetail) {
                // On PostDetail: only auto-open on very large screens (>= 1600px)
                if (width >= 1600) {
                    if (sidebarStore.isCollapsed) sidebarStore.toggleCollapsed();
                } else {
                    if (!sidebarStore.isCollapsed) sidebarStore.toggleCollapsed();
                }
            } else {
                if (width < 1312) {
                    if (!sidebarStore.isCollapsed) sidebarStore.toggleCollapsed();
                } else {
                    if (sidebarStore.isCollapsed) sidebarStore.toggleCollapsed();
                }
            }

            // Always close overlay on resize to desktop
            if (width >= 768) {
                sidebarStore.setOpen(false);
            }
        };

        window.addEventListener('resize', handleResize);
        handleResize(); // Initial call

        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Adaptive Sidebar logic based on routes
    useEffect(() => {
        const isPostDetail = location.pathname.startsWith("/post/");
        const wasPostDetail = prevPathname.current.startsWith("/post/");
        const isReels = location.pathname === "/reels";
        const wasReels = prevPathname.current === "/reels";

        const width = window.innerWidth;

        // Transition logic
        if ((isPostDetail && !wasPostDetail) || (isReels && !wasReels)) {
            // Entering a video/detail page -> collapse
            if (!isCollapsed) setCollapsed(true);
        } else if ((!isPostDetail && wasPostDetail) || (!isReels && wasReels)) {
            // Leaving a video/detail page -> return to default based on width
            if (width >= 1312) {
                if (isCollapsed) setCollapsed(false);
            }
        }

        prevPathname.current = location.pathname;
    }, [location.pathname, isCollapsed, setCollapsed]);

    return (
        <div className="min-h-[100dvh] bg-background text-foreground">
            <Header />

            <Sidebar />

            <main className={cn(
                "transition-all duration-300 ease-in-out",
                !isReelsPage
                    ? "pt-16 pb-16 md:pb-8"
                    : "h-screen pt-16 overflow-hidden",
                !isMobile && (isCollapsed ? "pl-[72px]" : "pl-64"),
                isMobile && isReelsPage && "pb-0" // Remove bottom padding for mobile reels
            )}>
                <AnimatePresence mode="popLayout" initial={false}>
                    <motion.div
                        key={location.pathname}
                        initial={{ opacity: 0, x: 100 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -100, scale: 0.95 }}
                        transition={{
                            type: "spring",
                            damping: 25,
                            stiffness: 200,
                            mass: 0.8
                        }}
                        className="h-full w-full"
                    >
                        <Outlet />
                    </motion.div>
                </AnimatePresence>
            </main>

            {/* Global Story Viewer */}
            <GlobalStoryViewer />

            {/* AI Chat Widget */}
            <AiChatBubble />
            <AiChatWindow />

            {/* Mobile Bottom Nav — hide when AI chat is open */}
            {!isAiChatOpen && !(isReelsPage && isMobile) && <BottomNav isReelsPage={isReelsPage} />}
        </div>
    );
};
