"use client";

import { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { 
  Plus, 
  Trash2, 
  GripVertical, 
  Loader2, 
  Check, 
  Folder, 
  FolderOpen, 
  ArrowLeft, 
  Filter, 
  User as UserIcon, 
  Users, 
  Bookmark, 
  Search, 
  ExternalLink, 
  FileText, 
  Link as LinkIcon, 
  Clock, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Pencil, 
  Share2, 
  Menu, 
  X,
  Sparkles,
  HelpCircle,
  Layers
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  getTasksAction, 
  createTaskAction, 
  updateTaskStatusAction, 
  deleteTaskAction,
  getUsersAction,
  getClientsAction,
  createClientAction,
  updateClientDescriptionAction,
  getCalendarEvents,
  getMomNotesAction,
  createStandaloneMomAction
} from "@/actions/actions";
import { getClientThemeByName, COLOR_OPTIONS_LIST } from "@/lib/client-colors";
import { isTaskForCurrentUser as checkTaskForUser } from "@/lib/task-utils";
import { toast } from "sonner";
import { useUser } from "@clerk/nextjs";

interface Task {
  id: string;
  title: string;
  client: string;
  type?: string | null;
  status: string;
  assignedBy?: string | null;
  assignee?: string | null;
  dueDate?: string | null;
  createdAt?: string | Date;
}

interface DbClient {
  id: string;
  name: string;
  color: string;
  description?: string | null;
}

interface CalendarEventItem {
  id: string;
  title: string;
  client: string;
  date: string;
  time?: string;
  meetLink?: string | null;
}

// Notion Card Type Pill Styling (Soft Luxury Palette)
const TYPE_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  Reels: { bg: "bg-[#27211e]", text: "text-[#e6bca6]", border: "border-[#45332a]" },
  Feeds: { bg: "bg-[#182322]", text: "text-[#a2dcd4]", border: "border-[#25423f]" },
  Story: { bg: "bg-[#231f28]", text: "text-[#d7c4ea]", border: "border-[#3f3150]" },
  Carousel: { bg: "bg-[#1c2420]", text: "text-[#b2dfc8]", border: "border-[#2c4739]" },
  Others: { bg: "bg-[#202023]", text: "text-[#c2c2c9]", border: "border-[#34343a]" },
};

interface TasksManagerProps {
  initialTasks?: Task[];
  initialClients?: DbClient[];
}

function TasksManagerContent({ initialTasks, initialClients }: TasksManagerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useUser();

  const [tasks, setTasks] = useState<Task[]>(initialTasks || []);
  const [dbClients, setDbClients] = useState<DbClient[]>(initialClients || []);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [availableUsers, setAvailableUsers] = useState<{ id: string; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(!initialTasks);
  const [isCreating, setIsCreating] = useState(false);

  // Navigasi View: 'my_tasks' | 'all_tasks' | '<ClientName>'
  const initialClientQuery = searchParams.get("client");
  const [selectedView, setSelectedView] = useState<string>(initialClientQuery || "my_tasks");

  // Mobile sidebar drawer state
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Search & Filter
  const [taskSearchQuery, setTaskSearchQuery] = useState("");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState("ALL");

  // Modal Tambah Client Baru
  const [isAddClientModalOpen, setIsAddClientModalOpen] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [newClientColor, setNewClientColor] = useState("sky");
  const [isSavingClient, setIsSavingClient] = useState(false);

  // Client Drive Link Modal
  const [isEditDriveLinkOpen, setIsEditDriveLinkOpen] = useState(false);
  const [driveLinkInput, setDriveLinkInput] = useState("");

  // Client Portal Description Editable State
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [descriptionInput, setDescriptionInput] = useState("");
  const [isSavingDesc, setIsSavingDesc] = useState(false);

  // State Drag and Drop
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  // State Standalone MoM
  const [standaloneMoms, setStandaloneMoms] = useState<any[]>([]);
  const [isCreatingMom, setIsCreatingMom] = useState(false);

  // Sinkronisasi query param ke state
  useEffect(() => {
    const clientParam = searchParams.get("client");
    if (clientParam) {
      setSelectedView(clientParam);
    }
  }, [searchParams]);

  // Load Data (secara paralel & non-blocking agar tasks dan clients langsung muncul)
  const loadData = useCallback(async () => {
    try {
      const tasksPromise = getTasksAction().then((tasksData) => {
        if (tasksData && Array.isArray(tasksData)) {
          setTasks(tasksData);
          setIsLoading(false);
          try {
            localStorage.setItem("SIKA_TASKS_CACHE_V1", JSON.stringify(tasksData));
          } catch {}
        }
      });

      const clientsPromise = getClientsAction().then((clientsData) => {
        if (clientsData && Array.isArray(clientsData)) {
          setDbClients(clientsData);
          try {
            localStorage.setItem("SIKA_CLIENTS_CACHE_V1", JSON.stringify(clientsData));
          } catch {}
        }
      });

      const usersPromise = getUsersAction().then((usersData) => {
        if (usersData && Array.isArray(usersData)) {
          setAvailableUsers(usersData);
        }
      });

      const eventsPromise = getCalendarEvents().then((eventsData) => {
        if (eventsData && Array.isArray(eventsData)) {
          setCalendarEvents(eventsData as any);
        }
      });

      const momsPromise = getMomNotesAction().then((momsData) => {
        if (momsData && Array.isArray(momsData)) {
          setStandaloneMoms(momsData as any);
        }
      });

      await Promise.allSettled([
        tasksPromise,
        clientsPromise,
        usersPromise,
        eventsPromise,
        momsPromise,
      ]);
    } catch (e) {
      console.error("Gagal memuat task:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialTasks) {
      try {
        const cachedTasks = localStorage.getItem("SIKA_TASKS_CACHE_V1");
        if (cachedTasks) {
          const parsed = JSON.parse(cachedTasks);
          if (Array.isArray(parsed)) {
            setTasks(parsed);
            setIsLoading(false);
          }
        }
      } catch {}
    } else {
      try {
        localStorage.setItem("SIKA_TASKS_CACHE_V1", JSON.stringify(initialTasks));
      } catch {}
    }

    if (!initialClients) {
      try {
        const cachedClients = localStorage.getItem("SIKA_CLIENTS_CACHE_V1");
        if (cachedClients) {
          const parsed = JSON.parse(cachedClients);
          if (Array.isArray(parsed)) setDbClients(parsed);
        }
      } catch {}
    } else {
      try {
        localStorage.setItem("SIKA_CLIENTS_CACHE_V1", JSON.stringify(initialClients));
      } catch {}
    }

    loadData();
  }, [initialTasks, initialClients, loadData]);

  // Cek apakah tugas ditujukan / men-tag user saat ini
  const isTaskForCurrentUser = useCallback((t: Task) => {
    return checkTaskForUser(t, user);
  }, [user]);

  // Daftar client dinamis (dari DB dan tasks)
  const clientList = useMemo(() => {
    const names = new Set<string>();
    dbClients.forEach((c) => {
      if (c.name && c.name.trim() && c.name !== "General") {
        names.add(c.name.trim());
      }
    });
    tasks.forEach((t) => {
      if (t.client && t.client.trim() && t.client !== "General") {
        names.add(t.client.trim());
      }
    });
    return Array.from(names).sort();
  }, [dbClients, tasks]);

  // Switcher View Handler
  const handleSelectView = (view: string) => {
    setSelectedView(view);
    setIsMobileSidebarOpen(false);
    setTaskSearchQuery("");
    setSelectedTypeFilter("ALL");
    setIsEditingDescription(false);

    // Update URL agar bisa di-share atau refresh
    if (view === "my_tasks") {
      router.replace("/tasks");
    } else {
      router.replace(`/tasks?client=${encodeURIComponent(view)}`);
    }
  };

  // Apakah sedang di dalam Client Page
  const isClientPage = selectedView !== "my_tasks";
  const activeClientName = isClientPage ? selectedView : "";
  const activeClientTheme = getClientThemeByName(activeClientName, dbClients);

  // Client Portal Description State & Handlers
  const getDefaultClientDescription = (name: string) =>
    `Welcome to your portal, ${name}!\n\nThis is a shared workspace to store meeting minutes, project details, link to files/assets.\n\nAt the bottom of this page, you'll see a "Progress Board", where we track what we're looking on.\n\nFeel free to contact us if you have any questions.\n\n#BetterWithSika`;

  const activeClientObj = useMemo(() => {
    return dbClients.find((c) => c.name.toLowerCase() === activeClientName.toLowerCase());
  }, [dbClients, activeClientName]);

  const currentDescription = useMemo(() => {
    if (!isClientPage) return "";
    if (activeClientObj?.description && activeClientObj.description.trim()) {
      return activeClientObj.description;
    }
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(`SIKA_CLIENT_DESC_${activeClientName}`);
        if (cached && cached.trim()) return cached;
      } catch {}
    }
    return getDefaultClientDescription(activeClientName);
  }, [isClientPage, activeClientObj, activeClientName]);

  const handleStartEditDescription = () => {
    setDescriptionInput(currentDescription);
    setIsEditingDescription(true);
  };

  const handleSaveDescription = async () => {
    if (!activeClientName || isSavingDesc) return;
    setIsSavingDesc(true);
    const trimmed = descriptionInput.trim() || getDefaultClientDescription(activeClientName);

    try {
      localStorage.setItem(`SIKA_CLIENT_DESC_${activeClientName}`, trimmed);
    } catch {}

    setDbClients((prev) =>
      prev.map((c) =>
        c.name.toLowerCase() === activeClientName.toLowerCase()
          ? { ...c, description: trimmed }
          : c
      )
    );

    try {
      await updateClientDescriptionAction(activeClientName, trimmed);
      toast.success("Portal description updated!");
    } catch (e: any) {
      console.error("Failed to save description:", e);
      toast.error("Failed to save description to server");
    } finally {
      setIsSavingDesc(false);
      setIsEditingDescription(false);
    }
  };

  // Tasks dihitung sesuai view:
  // 1. my_tasks: hanya tugas user ini
  // 2. Client Page: SEMUA tugas client tersebut (siapapun bisa lihat tanpa filter tag)
  const displayedTasks = useMemo(() => {
    let result = tasks;

    if (isClientPage) {
      // PENTING: Untuk client page, SEMUA orang bisa lihat brief client ini (tidak difilter tag)
      result = result.filter((t) => t.client.toLowerCase() === activeClientName.toLowerCase());
    } else {
      result = result.filter(isTaskForCurrentUser);
    }

    if (taskSearchQuery.trim()) {
      const q = taskSearchQuery.toLowerCase();
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.client.toLowerCase().includes(q) ||
          (t.assignee && t.assignee.toLowerCase().includes(q))
      );
    }

    if (selectedTypeFilter !== "ALL") {
      result = result.filter((t) => (t.type || "Feeds").toLowerCase() === selectedTypeFilter.toLowerCase());
    }

    return result;
  }, [tasks, isClientPage, activeClientName, isTaskForCurrentUser, taskSearchQuery, selectedTypeFilter]);

  // MoM / Agenda pertemuan untuk client aktif (Merge Calendar Events & Standalone MoMs)
  const clientMeetingNotes = useMemo(() => {
    if (!isClientPage) return [];
    const clientEvents = calendarEvents.filter(
      (ev) => ev.client && ev.client.toLowerCase() === activeClientName.toLowerCase()
    );
    const clientMoms = standaloneMoms.filter(
      (m) => m.client && m.client.toLowerCase() === activeClientName.toLowerCase()
    );

    const merged = [
      ...clientEvents.map((ev) => ({
        id: ev.id,
        title: ev.title,
        date: ev.date,
        time: ev.time,
        isCalendar: true,
      })),
      ...clientMoms.map((m) => ({
        id: m.id || m.eventId,
        title: m.title || "Minutes of Meeting",
        date: m.date || new Date(m.createdAt).toISOString().split("T")[0],
        time: m.time || "",
        isCalendar: false,
      })),
    ];

    const seen = new Set<string>();
    return merged.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [isClientPage, calendarEvents, standaloneMoms, activeClientName]);

  // Handler buat standalone MoM (tanpa schedule)
  const handleCreateStandaloneMom = async (targetClient?: string) => {
    if (isCreatingMom) return;
    setIsCreatingMom(true);
    const clientName = targetClient || (isClientPage ? activeClientName : "General");
    try {
      const res = await createStandaloneMomAction({
        client: clientName,
        title: `MoM - ${clientName}`,
        creatorName: user?.fullName || user?.username || "Team",
      });
      if (res && res.success && res.note) {
        toast.success("MoM note created!");
        router.push(`/mom/${res.note.id}`);
      } else {
        toast.error("Failed to create MoM note");
      }
    } catch (err) {
      console.error("Gagal create MoM:", err);
      toast.error("Failed to create MoM note");
    } finally {
      setIsCreatingMom(false);
    }
  };

  // Drive link per client (localStorage persistent)
  const clientDriveLink = useMemo(() => {
    if (!isClientPage || typeof window === "undefined") return "";
    try {
      const saved = localStorage.getItem(`SIKA_CLIENT_DRIVE_${activeClientName}`);
      if (saved) return saved;
    } catch {}
    return `https://drive.google.com/drive/search?q=${encodeURIComponent(activeClientName)}`;
  }, [isClientPage, activeClientName]);

  const handleSaveDriveLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClientName) return;
    try {
      localStorage.setItem(`SIKA_CLIENT_DRIVE_${activeClientName}`, driveLinkInput.trim());
      toast.success("Google Drive Link client berhasil diperbarui!");
      setIsEditDriveLinkOpen(false);
    } catch {
      toast.error("Gagal menyimpan link");
    }
  };

  // Buat new task ala Notion: langsung pre-fill client & buka editor brief
  const handleCreateNewTask = async (prefilledClient?: string, prefilledStatus?: string) => {
    if (isCreating) return;
    setIsCreating(true);

    try {
      const creatorName = user?.fullName || user?.username || "You";
      const defaultAssignee = creatorName;
      const targetClient = prefilledClient || (isClientPage ? activeClientName : clientList[0] || "General");
      const targetStatus = prefilledStatus || "todo";

      const res = await createTaskAction({
        title: "Untitled Task",
        status: targetStatus,
        client: targetClient,
        type: "Feeds",
        assignee: defaultAssignee,
        assignedBy: creatorName,
        brief: "",
      });

      if (res && res.success && res.task) {
        toast.success("Brief baru dibuat! Membuka editor...");
        router.push(`/tasks/${res.task.id}`);
      } else {
        toast.error("Gagal membuat task: " + (res?.error || "Error database"));
        setIsCreating(false);
      }
    } catch {
      toast.error("Gagal membuat task baru");
      setIsCreating(false);
    }
  };

  // Tambah Client Baru
  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newClientName.trim();
    if (!trimmed) {
      toast.error("Nama client tidak boleh kosong");
      return;
    }

    setIsSavingClient(true);
    try {
      const res = await createClientAction({
        name: trimmed,
        color: newClientColor,
      });

      if (res && res.success && res.client) {
        toast.success(`Client "${res.client.name}" berhasil ditambahkan!`);
        setDbClients((prev) => [...prev, res.client!]);
        setIsAddClientModalOpen(false);
        setNewClientName("");
        handleSelectView(res.client.name);
      } else {
        toast.error(res?.error || "Gagal membuat client");
      }
    } catch (e: any) {
      toast.error("Gagal membuat client: " + e?.message);
    } finally {
      setIsSavingClient(false);
    }
  };

  // Update Status / Move Task
  const moveTask = async (id: string, newStatus: string) => {
    const targetCol = notionColumns.find((c) => c.key === newStatus);
    const targetLabel = targetCol?.label || newStatus;

    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t)));
    try {
      const res = await updateTaskStatusAction(id, newStatus);
      if (res && res.success) {
        toast.success(`Brief moved to ${targetLabel}`);
      } else {
        toast.error(res?.error || "Failed to update brief status");
        loadData();
      }
    } catch {
      toast.error("Failed to update brief status");
      loadData();
    }
  };

  // Handler Drag and Drop
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverCol(null);
  };

  const handleDragOver = (e: React.DragEvent, colKey: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverCol !== colKey) {
      setDragOverCol(colKey);
    }
  };

  const handleDragLeave = (e: React.DragEvent, colKey: string) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    if (dragOverCol === colKey) {
      setDragOverCol(null);
    }
  };

  const handleDrop = async (e: React.DragEvent, newStatus: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain") || draggedTaskId;
    setDragOverCol(null);
    setDraggedTaskId(null);

    if (!taskId) return;
    const currentTask = tasks.find((t) => t.id === taskId);
    if (!currentTask) return;

    // Cek apakah task sudah berada di status/kolom ini
    const targetCol = notionColumns.find((c) => c.key === newStatus);
    if (targetCol && targetCol.filter(currentTask.status || "")) {
      return;
    }

    await moveTask(taskId, newStatus);
  };

  const handleDeleteTask = async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    try {
      await deleteTaskAction(id);
      toast.success("Task dihapus");
    } catch {
      loadData();
    }
  };

  // =========================================================
  // DEFINISI KOLOM KANBAN (7 Kolom Lengkap ala Notion)
  // Berlaku untuk Client Page maupun My Tasks
  // =========================================================
  const notionColumns = [
    { 
      key: "todo", 
      label: "To Do", 
      filter: (s: string) => {
        const norm = (s || "").toLowerCase().trim();
        return !norm || norm === "todo" || norm === "no_status";
      },
      dotColor: "#71717a"
    },
    { 
      key: "in_progress", 
      label: "In Progress", 
      filter: (s: string) => {
        const norm = (s || "").toLowerCase().trim();
        return norm === "in_progress" || norm === "in progress";
      },
      dotColor: "#d97706"
    },
    { 
      key: "done", 
      label: "Done", 
      filter: (s: string) => {
        const norm = (s || "").toLowerCase().trim();
        if (norm === "brief ready" || norm === "brief_ready") return false;
        return norm === "done" || norm === "completed" || norm === "published" || norm === "ready to publish";
      },
      dotColor: "#10b981"
    },
    { 
      key: "Brief Ready", 
      label: "Brief Ready", 
      filter: (s: string) => {
        const norm = (s || "").toLowerCase().trim();
        return norm === "brief ready" || norm === "brief_ready";
      },
      dotColor: "#f43f5e"
    },
    { 
      key: "Editing", 
      label: "Editing", 
      filter: (s: string) => {
        const norm = (s || "").toLowerCase().trim();
        return norm === "editing";
      },
      dotColor: "#38bdf8"
    },
    { 
      key: "Edited", 
      label: "Edited", 
      filter: (s: string) => {
        const norm = (s || "").toLowerCase().trim();
        return norm === "edited";
      },
      dotColor: "#eab308"
    },
    { 
      key: "Revisi", 
      label: "Revisi", 
      filter: (s: string) => {
        const norm = (s || "").toLowerCase().trim();
        return norm === "revisi" || norm === "revision";
      },
      dotColor: "#f97316"
    },
  ];

  const currentColumns = notionColumns;

  return (
    <div className="w-full flex flex-col lg:flex-row items-start gap-5 relative">
      
      {/* ========================================================= */}
      {/* 1. SIDEBAR KIRI: NOTION-STYLE CLIENT FOLDERS & NAVIGATION */}
      {/* ========================================================= */}
      
      {/* Mobile Sidebar Toggle Button */}
      <div className="lg:hidden w-full flex items-center justify-between bg-[#141416] border border-zinc-800 p-3 rounded-xl mb-1">
        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen(true)}
          className="flex items-center gap-2 text-xs font-semibold text-white bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 rounded-lg transition"
        >
          <Menu size={15} />
          <span>Open Client Folders ({clientList.length})</span>
        </button>

        <span className="text-xs text-zinc-400 font-medium">
          {isClientPage ? `📁 ${activeClientName}` : "👤 My Tasks"}
        </span>
      </div>

      {/* Backdrop Mobile Drawer */}
      {isMobileSidebarOpen && (
        <div 
          onClick={() => setIsMobileSidebarOpen(false)}
          className="lg:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-xs animate-in fade-in"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`
          fixed lg:static top-0 bottom-0 left-0 z-50 lg:z-auto
          w-72 lg:w-64 bg-[#121214] border-r lg:border border-[#222226] lg:rounded-2xl
          p-4 flex flex-col gap-4 shadow-xl lg:shadow-sm shrink-0 transition-transform duration-200
          overflow-y-auto no-scrollbar
          ${isMobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Workspace Brand Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#27272a] border border-zinc-700 flex items-center justify-center text-amber-500 font-bold text-xs shadow-xs">
              <Bookmark size={14} className="fill-current" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white tracking-tight leading-tight">Sika Creative HQ</h3>
              <p className="text-[10px] text-zinc-400">Task Operations</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(false)}
            className="lg:hidden text-zinc-400 hover:text-white p-1 rounded-lg"
          >
            <X size={16} />
          </button>
        </div>

        {/* Quick Views (Tugas Saya) */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider px-2 py-1">
            General Views
          </div>

          <button
            type="button"
            onClick={() => handleSelectView("my_tasks")}
            className={`w-full px-2.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer flex items-center justify-between ${
              selectedView === "my_tasks"
                ? "bg-[#252529] text-white border border-zinc-700 shadow-xs"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/40"
            }`}
          >
            <div className="flex items-center gap-2">
              <UserIcon size={14} className={selectedView === "my_tasks" ? "text-amber-400" : "text-zinc-400"} />
              <span>My Tasks</span>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 ">
              {tasks.filter(isTaskForCurrentUser).length}
            </span>
          </button>
        </div>

        <div className="border-t border-zinc-800/70 pt-3 flex flex-col gap-2">
          {/* Section Header: Client Pages */}
          <div className="flex items-center justify-between px-2">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              Client Pages ({clientList.length})
            </span>
            <button
              type="button"
              onClick={() => setIsAddClientModalOpen(true)}
              className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-0.5 bg-zinc-800/80 hover:bg-zinc-700 px-1.5 py-0.5 rounded transition cursor-pointer"
              title="Add New Client"
            >
              <Plus size={11} />
              <span>Client</span>
            </button>
          </div>

          {/* List Client Folders */}
          <div className="flex flex-col gap-1 max-h-[500px] overflow-y-auto no-scrollbar">
            {clientList.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-zinc-500 italic">
                No client folders yet
              </div>
            ) : (
              clientList.map((clientName) => {
                const isSelected = selectedView === clientName;
                const clientTasksCount = tasks.filter((t) => t.client.toLowerCase() === clientName.toLowerCase()).length;
                const theme = getClientThemeByName(clientName, dbClients);

                return (
                  <button
                    key={clientName}
                    type="button"
                    onClick={() => handleSelectView(clientName)}
                    className={`w-full px-2.5 py-2 rounded-xl text-xs transition cursor-pointer flex items-center justify-between text-left group ${
                      isSelected
                        ? "bg-[#252529] text-white border border-zinc-700 font-semibold shadow-xs"
                        : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40"
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate flex-1 mr-1">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: theme.dot }}
                      />
                      <span className="truncate">{clientName}</span>
                    </div>

                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800/80 text-zinc-400  shrink-0 group-hover:text-zinc-200">
                      {clientTasksCount}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Bottom Helper Info */}
        <div className="mt-auto pt-4 border-t border-zinc-800/70 text-[10px] text-zinc-500 leading-relaxed">
          All client briefs are shared and viewable by the entire team.
        </div>
      </aside>

      {/* ========================================================= */}
      {/* 2. AREA UTAMA: NOTION WORKSPACE PAGE ATAU GENERAL VIEW   */}
      {/* ========================================================= */}
      <main className="flex-1 w-full min-w-0 flex flex-col gap-5">
        
        {/* ======================================================= */}
        {/* VIEW A: NOTION CLIENT WORKSPACE PORTAL (SEPERTI GAMBAR) */}
        {/* ======================================================= */}
        {isClientPage ? (
          <div className="flex flex-col gap-6 animate-in fade-in duration-200">

            {/* Notion Page Banner & Header */}
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-4 flex-wrap">
                <div className="w-14 h-14 rounded-2xl bg-[#1e1e22] border border-zinc-700/80 flex items-center justify-center text-amber-500 shadow-sm shrink-0">
                  <Bookmark size={28} className="fill-current" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white uppercase">
                      {activeClientName}
                    </h1>
                  </div>

                  <p className="text-xs text-zinc-400 mt-1">
                    {displayedTasks.length} task briefs • Shared with entire team
                  </p>
                </div>

                {/* "+ New Task in Client" Button */}
                <button
                  onClick={() => handleCreateNewTask(activeClientName)}
                  disabled={isCreating}
                  className="bg-white hover:bg-zinc-200 text-black font-semibold px-4 py-2 rounded-xl text-xs transition flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50 ml-auto"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating Brief...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>New Task in {activeClientName}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Description Box (Editable ala Notion) */}
              <div className="bg-[#141417] border border-[#222226] p-4 rounded-2xl text-xs leading-relaxed text-zinc-300 relative group">
                {isEditingDescription ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                      <span className="text-[11px] font-semibold text-zinc-300">Edit Portal Description</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEditingDescription(false)}
                          className="px-2.5 py-1 rounded-lg text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 text-[11px] transition cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveDescription}
                          disabled={isSavingDesc}
                          className="px-3 py-1 rounded-lg bg-white hover:bg-zinc-200 text-black font-semibold text-[11px] transition cursor-pointer disabled:opacity-50 flex items-center gap-1"
                        >
                          {isSavingDesc ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                    <textarea
                      value={descriptionInput}
                      onChange={(e) => setDescriptionInput(e.target.value)}
                      rows={6}
                      className="w-full bg-[#101012] border border-zinc-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-zinc-500 leading-relaxed resize-y font-normal"
                      placeholder="Write portal description..."
                    />
                  </div>
                ) : (
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="whitespace-pre-line space-y-2 flex-1 text-zinc-300">
                        {currentDescription}
                      </div>
                      <button
                        type="button"
                        onClick={handleStartEditDescription}
                        className="opacity-70 hover:opacity-100 p-1.5 rounded-lg text-zinc-400 hover:text-white bg-zinc-800/60 hover:bg-zinc-800 transition flex items-center gap-1 text-[11px] shrink-0 cursor-pointer"
                        title="Edit description"
                      >
                        <Pencil size={11} />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Notion Quick Sections (LINKS & NOTES) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              
              {/* 1. LINKS SECTION */}
              <div className="bg-[#141416] border border-[#222226] p-4 rounded-2xl flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <LinkIcon size={13} className="text-sky-400" />
                    <span>LINKS</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setDriveLinkInput(clientDriveLink);
                      setIsEditDriveLinkOpen(true);
                    }}
                    className="text-[10px] text-zinc-500 hover:text-white flex items-center gap-1 transition"
                  >
                    <Pencil size={11} />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="space-y-1.5 flex-1">
                  <a
                    href={clientDriveLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-xl bg-[#1a1a1e] hover:bg-[#222228] border border-zinc-800 text-xs text-white transition flex items-center justify-between group"
                  >
                    <span className="font-semibold truncate text-[11px]">
                      📁 {activeClientName} - DRIVE LINK
                    </span>
                    <ExternalLink size={12} className="text-zinc-500 group-hover:text-white shrink-0 ml-1.5" />
                  </a>

                  <p className="text-[10px] text-zinc-500 px-1 pt-1">
                    Use this link to access Google Drive project assets for {activeClientName}.
                  </p>
                </div>
              </div>

              {/* 2. NOTES / MOM SECTION */}
              <div className="bg-[#141416] border border-[#222226] p-4 rounded-2xl flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <FileText size={13} className="text-amber-400" />
                    <span>NOTES & MOM</span>
                  </h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCreateStandaloneMom(activeClientName)}
                      disabled={isCreatingMom}
                      className="text-[10px] text-zinc-300 hover:text-white px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-zinc-700 transition flex items-center gap-1 cursor-pointer border border-zinc-700/60"
                      title="Create MoM without scheduling"
                    >
                      <Plus size={10} />
                      <span>New MoM</span>
                    </button>
                    <Link
                      href="/calendar"
                      className="text-[10px] text-zinc-500 hover:text-white transition"
                    >
                      Calendar
                    </Link>
                  </div>
                </div>

                <div className="space-y-1.5 flex-1 max-h-36 overflow-y-auto no-scrollbar">
                  {clientMeetingNotes.length === 0 ? (
                    <div className="p-3 rounded-xl bg-[#1a1a1e] border border-zinc-800/80 text-[11px] text-zinc-500 italic">
                      No MoM notes recorded yet for {activeClientName}.
                    </div>
                  ) : (
                    clientMeetingNotes.map((m) => (
                      <Link
                        key={m.id}
                        href={`/mom/${m.id}`}
                        className="p-2 rounded-xl bg-[#1a1a1e] hover:bg-[#222228] border border-zinc-800 text-xs text-zinc-200 transition flex items-center justify-between group block"
                      >
                        <div className="truncate mr-1">
                          <span className="font-medium text-white block truncate text-[11px] group-hover:text-amber-400">
                            👥 {m.title}
                          </span>
                          <span className="text-[9px] text-zinc-500  block">
                            {m.date} {m.time ? `• ${m.time} WIB` : ""}
                          </span>
                        </div>
                        <ChevronRight size={12} className="text-zinc-500 group-hover:text-white shrink-0" />
                      </Link>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* Notion Board Header & Filter */}
            <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                  <Layers size={16} className="text-amber-500" />
                  <span>PROGRESS BOARD</span>
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700 ">
                  {displayedTasks.length} Cards
                </span>
              </div>

              {/* Filter Type (Feeds, Story, Reels, Carousel, Others) & Search */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1 bg-[#161619] p-1 rounded-xl border border-zinc-800 text-[11px]">
                  {["ALL", "Feeds", "Story", "Reels", "Carousel", "Others"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSelectedTypeFilter(t)}
                      className={`px-2 py-1 rounded-lg transition cursor-pointer font-medium ${
                        selectedTypeFilter === t
                          ? "bg-zinc-700 text-white shadow-xs"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-2 text-zinc-500" />
                  <input
                    type="text"
                    value={taskSearchQuery}
                    onChange={(e) => setTaskSearchQuery(e.target.value)}
                    placeholder="Search brief..."
                    className="w-36 sm:w-44 bg-[#141416] border border-zinc-800 rounded-xl pl-8 pr-2.5 py-1 text-xs text-white focus:outline-none focus:border-zinc-500"
                  />
                </div>
              </div>
            </div>

          </div>
        ) : (
          
          /* ======================================================= */
          /* VIEW B: GENERAL TASK OPERATIONS (TUGAS SAYA / TIM)      */
          /* ======================================================= */
          <div className="flex flex-col gap-4 animate-in fade-in duration-200">
            {/* Header General */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  My Tasks
                </h1>
                <p className="text-xs text-zinc-400 mt-1">
                  Showing briefs tagging you or created by you.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCreateStandaloneMom()}
                  disabled={isCreatingMom}
                  className="bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700 font-semibold px-3.5 py-2 rounded-xl text-xs transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                  title="Create Minutes of Meeting (MoM) directly"
                >
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span>New MoM</span>
                </button>

                <button
                  onClick={() => handleCreateNewTask()}
                  disabled={isCreating}
                  className="bg-white hover:bg-zinc-200 text-black font-semibold px-4 py-2 rounded-xl text-xs transition flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating Brief...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>New Task</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Quick Search */}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
              <div className="text-xs text-zinc-400">
                Total briefs: <span className="font-semibold text-white">{displayedTasks.length}</span>
              </div>

              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-2 text-zinc-500" />
                <input
                  type="text"
                  value={taskSearchQuery}
                  onChange={(e) => setTaskSearchQuery(e.target.value)}
                  placeholder="Search briefs or assignees..."
                  className="w-48 sm:w-64 bg-[#141416] border border-zinc-800 rounded-xl pl-8 pr-2.5 py-1 text-xs text-white focus:outline-none focus:border-zinc-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. KANBAN PROGRESS BOARD (HORIZONTAL COLUMNS)             */}
        {/* ========================================================= */}
        <div className="w-full overflow-x-auto pb-4 no-scrollbar">
          <div className="flex items-start gap-3.5 min-w-max">
            {currentColumns.map((col) => {
              const colTasks = displayedTasks.filter((t) => col.filter(t.status || ""));
              const isOver = dragOverCol === col.key;

              return (
                <div
                  key={col.key}
                  onDragOver={(e) => handleDragOver(e, col.key)}
                  onDragLeave={(e) => handleDragLeave(e, col.key)}
                  onDrop={(e) => handleDrop(e, col.key)}
                  className={`bg-[#121214] p-3 rounded-2xl border transition-all duration-200 flex flex-col gap-2.5 shadow-sm min-h-[360px] w-[275px] shrink-0 ${
                    isOver 
                      ? "border-zinc-500/70 bg-[#161619] ring-1 ring-zinc-500/30 scale-[1.005]" 
                      : "border-[#222226]"
                  }`}
                >
                {/* Column Header */}
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5 truncate">
                    <span 
                      className="w-2 h-2 rounded-full shrink-0" 
                      style={{ backgroundColor: col.dotColor }} 
                    />
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-zinc-300 truncate">
                      {col.label}
                    </h4>
                  </div>
                  <span className="text-[10px] bg-[#1a1a1e] text-zinc-400 px-1.5 py-0.5 rounded  font-medium border border-[#27272a]">
                    {colTasks.length}
                  </span>
                </div>

                {/* Cards Container */}
                <div className="flex flex-col gap-2 flex-1">
                  {colTasks.length === 0 ? (
                    <div className={`py-10 text-center text-[11px] text-zinc-600 italic border border-dashed rounded-xl transition ${
                      isOver ? "border-zinc-500/60 bg-zinc-800/30 text-zinc-300" : "border-zinc-800/40"
                    }`}>
                      {isOver ? "Drop here" : "Empty"}
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const isBeingDragged = draggedTaskId === task.id;
                      const taskType = task.type || "Feeds";
                      const typeStyle = TYPE_STYLES[taskType] || TYPE_STYLES.Others;
                      const theme = getClientThemeByName(task.client, dbClients);

                      return (
                        <div
                          key={task.id}
                          draggable={true}
                          onDragStart={(e) => handleDragStart(e, task.id)}
                          onDragEnd={handleDragEnd}
                          className={`bg-[#17171a] p-3 rounded-xl border shadow-sm flex flex-col gap-2 transition-all cursor-grab active:cursor-grabbing select-none group ${
                            isBeingDragged
                              ? "opacity-40 border-dashed border-zinc-500 scale-[0.99]"
                              : "border-[#242428] hover:border-zinc-600 hover:bg-[#1a1a1e]"
                          }`}
                        >
                          {/* Card Header: Type Tag & Grip */}
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 truncate">
                              <GripVertical size={12} className="text-zinc-600 group-hover:text-zinc-400 shrink-0 cursor-grab" />
                              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${typeStyle.bg} ${typeStyle.text} ${typeStyle.border}`}>
                                {taskType}
                              </span>

                              {/* Tampilkan client tag jika sedang di General View */}
                              {!isClientPage && (
                                <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded border truncate ${theme.badge}`}>
                                  {task.client}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteTask(task.id);
                              }}
                              title="Delete Task"
                              className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>

                          {/* Title Link to Brief Editor */}
                          <Link 
                            href={`/tasks/${task.id}`}
                            draggable={false}
                            className="hover:underline cursor-pointer"
                          >
                            <p draggable={false} className="text-xs font-semibold text-zinc-100 leading-snug group-hover:text-white transition-colors line-clamp-2">
                              {task.title || "Untitled Task"}
                            </p>
                          </Link>

                          {/* Assignee & Due Date */}
                          <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-1 border-t border-zinc-800/60 flex-wrap gap-1">
                            {task.assignee ? (
                              <div className="flex items-center gap-1 truncate max-w-[130px]">
                                <span className="text-zinc-300 font-medium truncate">
                                  @{task.assignee.split(",")[0]?.trim()}
                                </span>
                              </div>
                            ) : (
                              <span className="text-zinc-600">Unassigned</span>
                            )}

                            {task.dueDate && (
                              <span className="text-[9px] text-zinc-400 ">
                                {task.dueDate}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* + New Task at Bottom of Column */}
                <button
                  type="button"
                  onClick={() => handleCreateNewTask(isClientPage ? activeClientName : undefined, col.key)}
                  className="w-full py-1.5 rounded-lg border border-dashed border-zinc-800 hover:border-zinc-700 text-zinc-500 hover:text-zinc-300 text-[11px] transition flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus size={11} />
                  <span>New page</span>
                </button>
              </div>
            );
          })}
          </div>
        </div>

      </main>

      {/* ========================================================= */}
      {/* 4. MODAL TAMBAH CLIENT BARU                               */}
      {/* ========================================================= */}
      {isAddClientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-[#18181c] border border-zinc-800 rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Bookmark size={15} className="text-amber-500" />
                <span>Add New Client Folder</span>
              </div>
              <button
                type="button"
                onClick={() => setIsAddClientModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Client Name (Folder)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AKASA LAND, APERIO"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  className="w-full bg-[#131316] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1.5">
                  Folder Theme Color
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_OPTIONS_LIST.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setNewClientColor(c.key)}
                      className={`w-6 h-6 rounded-full flex items-center justify-center transition cursor-pointer ${
                        newClientColor === c.key ? "ring-2 ring-white scale-110" : "opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: c.dot }}
                      title={c.label}
                    >
                      {newClientColor === c.key && <Check size={11} className="text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => setIsAddClientModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingClient}
                  className="px-4 py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-black text-xs font-semibold transition flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingClient ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                  <span>Create Folder</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 5. MODAL EDIT GOOGLE DRIVE LINK                           */}
      {/* ========================================================= */}
      {isEditDriveLinkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-[#18181c] border border-zinc-800 rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <LinkIcon size={15} className="text-sky-400" />
                <span>Google Drive Link - {activeClientName}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsEditDriveLinkOpen(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSaveDriveLink} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Google Drive Folder URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://drive.google.com/drive/folders/..."
                  value={driveLinkInput}
                  onChange={(e) => setDriveLinkInput(e.target.value)}
                  className="w-full bg-[#131316] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => setIsEditDriveLinkOpen(false)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-black text-xs font-semibold transition"
                >
                  Save Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}


export function TasksManager({ initialTasks, initialClients }: TasksManagerProps) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-zinc-500">Loading Task Operations...</div>}>
      <TasksManagerContent initialTasks={initialTasks} initialClients={initialClients} />
    </Suspense>
  );
}
