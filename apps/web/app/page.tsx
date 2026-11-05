import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Planner from "./planner";
export const dynamic = "force-dynamic";
export default async function Home() {
  const cookie = (await headers()).get("cookie") || "";
  let user: { id: string; name: string; email: string } | undefined;
  try {
    const response = await fetch(
      `${process.env.API_PROXY_ORIGIN || "http://127.0.0.1:4000"}/api/auth/me`,
      { headers: { cookie }, cache: "no-store" },
    );
    if (!response.ok && response.status !== 401)
      throw Error("Workspace temporarily unavailable");
    if (response.ok) {
      const data = await response.json();
      user = data.user;
    }
  } catch {
    return (
      <div className="service-unavailable">
        <h1>Your planner is taking a moment.</h1>
        <p>
          We couldn't load your workspace right now. Please try again in a
          moment.
        </p>
        <a className="button primary" href="/">
          Try again
        </a>
      </div>
    );
  }
  if (!user) redirect("/login");
  return <Planner userKey={user.id} userName={user.name} />;
}
