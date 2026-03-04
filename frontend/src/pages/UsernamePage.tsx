import { useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { socialService } from "@/services/api/social";
import { Loader2 } from "lucide-react";

/**
 * housemobile.uz/johndoe -> StoreProfile page
 * Looks up the username in DB and redirects to /profile/:uuid
 */
export default function UsernamePage() {
    const { username } = useParams<{ username: string }>();
    const navigate = useNavigate();

    useEffect(() => {
        if (!username) {
            navigate("/", { replace: true });
            return;
        }

        socialService.getProfileByUsername(username).then((profile) => {
            if (profile?.id) {
                navigate(`/profile/${profile.id}`, { replace: true });
            } else {
                navigate("/404", { replace: true });
            }
        });
    }, [username]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-background">
            <div className="flex flex-col items-center gap-4">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground font-medium">@{username}</p>
            </div>
        </div>
    );
}
