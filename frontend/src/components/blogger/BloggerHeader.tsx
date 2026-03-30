import { Menu, Bell, Moon, Sun, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";

interface HeaderProps {
    sidebarOpen: boolean;
    setSidebarOpen: (v: boolean) => void;
}

export const BloggerHeader = ({ sidebarOpen, setSidebarOpen }: HeaderProps) => {
    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();

    return (
        <header className="sticky top-0 z-50 flex w-full bg-card/80 backdrop-blur-xl border-b border-border shadow-sm">
            <div className="flex flex-grow items-center justify-between px-4 py-4 md:px-6 2xl:px-8">
                <div className="flex items-center gap-3">
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Menyuni ochish"
                        className="lg:hidden"
                        onClick={() => setSidebarOpen(!sidebarOpen)}
                    >
                        <Menu className="h-5 w-5" />
                    </Button>

                    <div className="hidden md:flex items-center gap-2">
                        <span className="text-sm font-semibold text-muted-foreground">Blogger Panel</span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Mavzuni o'zgartirish"
                        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                        className="rounded-xl h-10 w-10"
                    >
                        <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                        <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                    </Button>

                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Bildirishnomalar"
                        className="rounded-xl h-10 w-10 relative"
                    >
                        <Bell className="h-5 w-5" />
                    </Button>

                    <Button
                        onClick={() => navigate('/upload')}
                        size="sm"
                        className="hidden sm:flex rounded-xl font-semibold bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 transition-opacity gap-2"
                    >
                        <PlusCircle className="h-4 w-4" />
                        Kontent yuklash
                    </Button>
                </div>
            </div>
        </header>
    );
};
