import { TasksManager } from "@/components/TasksManager";
import { MobileContainer } from "@/components/MobileContainer";
import { getTasksAction, getClientsAction } from "@/actions/actions";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const [initialTasks, initialClients] = await Promise.all([
    getTasksAction(),
    getClientsAction(),
  ]);

  return (
    <MobileContainer>
      <div className="flex-1 flex flex-col py-1 pb-24">
        <TasksManager initialTasks={initialTasks} initialClients={initialClients} />
      </div>
    </MobileContainer>
  );
}
