import { Outlet, useLocation, useNavigate } from "react-router-dom";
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
    const navigate = useNavigate();
    const isMobile = useIsMobile();
    const isReelsPage = location.pathname === "/reels";
    const { isCollapsed, setCollapsed } = useSidebarStore();
    const isAiChatOpen = useAiChatStore((s) => s.isOpen);
    const prevPathname = useRef(location.pathname);

    // Bottom Nav Routes Order for swiping
    const navRoutes = ["/", "/products", "/upload", "/reels", "/profile"];
    const currentIndex = navRoutes.indexOf(location.pathname);

    const handleSwipe = (direction: "left" | "right") => {
        if (!isMobile || currentIndex === -1) return;

        if (direction === "left" && currentIndex < navRoutes.length - 1) {
            navigate(navRoutes[currentIndex + 1]);
        } else if (direction === "right" && currentIndex > 0) {
            navigate(navRoutes[currentIndex - 1]);
        }
    };

    // YouTube-style Adaptive Sidebar
    useEffect(() => {
        const handleResize = () => {
            const width = window.innerWidth;
            const sidebarStore = useSidebarStore.getState();

            if (width < 1312) {
                if (!sidebarStore.isCollapsed) sidebarStore.toggleCollapsed();
            } else {
                if (sidebarStore.isCollapsed) {
                    sidebarStore.toggleCollapsed();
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
                    ? "min-h-[calc(100dvh-64px)] pt-16 pb-16 md:pb-8"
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
                        drag={isMobile ? "x" : false}
                        dragConstraints={{ left: 0, right: 0 }}
                        dragElastic={0.2}
                        onDragEnd={(_, info) => {
                            const threshold = 80;
                            if (info.offset.x < -threshold) handleSwipe("left");
                            else if (info.offset.x > threshold) handleSwipe("right");
                        }}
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
