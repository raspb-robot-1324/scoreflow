import { HomeHero } from "@/components/home-hero";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/db";

export default async function HomePage() {
  const [user, db] = await Promise.all([getSessionUser(), readDb()]);
  const href = user
    ? user.role === "unassigned"
      ? "/join"
      : "/dashboard"
    : "/login";
  const event = db.events[0];

  return (
    <main className="min-h-screen">
      <HomeHero
        href={href}
        signedIn={Boolean(user)}
        eventName={event?.name}
        phase={event?.phase}
        showLeaderboard={user?.role !== "voter"}
        showGallery={
          !user ||
          user.role === "unassigned"
        }
      />
    </main>
  );
}
