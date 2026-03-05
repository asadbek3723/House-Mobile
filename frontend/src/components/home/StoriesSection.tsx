import StoriesBar from "@/components/stories/StoriesBar";
import { useAuthStore } from "@/store/authStore";
import { useStoryStore } from "@/store/storyStore";

export function StoriesSection() {
    const { isAuthenticated, user } = useAuthStore();
    const { openCreator } = useStoryStore();

    const handleCreateStory = () => {
        if (!isAuthenticated) {
            window.location.href = '/auth';
            return;
        }

        openCreator();
    };

    // Check if user can create stories - Allow all authenticated users
    const canCreateStory = isAuthenticated;

    return (
        <div className="border-b border-border/50">
            <StoriesBar
                showCreateButton={canCreateStory}
                onCreateStory={handleCreateStory}
                className="max-w-screen-2xl mx-auto"
            />
        </div>
    );
}
