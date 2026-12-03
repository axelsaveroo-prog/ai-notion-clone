import { headers } from "next/headers";
import { HomeClient } from "@/components/HomeClient";
import { getTasksAction } from "@/actions/actions";

export const dynamic = "force-dynamic";

export default async function Home() {
  const headersList = await headers();
  const host = headersList.get("host") || "";
  const isAppDomain =
    host.startsWith("app.") ||
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1");

  const initialTasks = isAppDomain ? await getTasksAction() : undefined;

  return <HomeClient initialIsAppDomain={isAppDomain} initialTasks={initialTasks} />;
}
