export interface UserIdentity {
  fullName?: string | null;
  firstName?: string | null;
  username?: string | null;
  primaryEmailAddress?: { emailAddress?: string | null } | null;
}

export interface TaskOwnershipFields {
  assignee?: string | null;
  assignedBy?: string | null;
}

const SHARED_ASSIGNEE_KEYWORDS = new Set(["you", "team", "all"]);

function normalizeText(value?: string | null): string {
  return (value || "").toLowerCase().trim();
}

function getUserIdentifiers(user?: UserIdentity | null): string[] {
  if (!user) return [];
  const raw = [
    user.fullName,
    user.firstName,
    user.username,
    user.primaryEmailAddress?.emailAddress,
  ];
  return Array.from(
    new Set(raw.map(normalizeText).filter((val) => val.length > 0))
  );
}

function matchesUserIdentifier(candidate: string, identifiers: string[]): boolean {
  if (!candidate) return false;
  if (SHARED_ASSIGNEE_KEYWORDS.has(candidate)) return true;
  return identifiers.some(
    (id) =>
      candidate === id ||
      (id.length >= 2 &&
        candidate.length >= 2 &&
        (candidate.includes(id) || id.includes(candidate)))
  );
}

/**
 * Checks whether a task belongs in the current user's personal views
 * ("FOR YOU — Tasks" and "My Tasks") so both views always stay in sync.
 */
export function isTaskForCurrentUser(
  task: TaskOwnershipFields,
  user?: UserIdentity | null
): boolean {
  if (!user) return true;

  if (!task.assignee || !task.assignee.trim()) {
    return true;
  }

  const identifiers = getUserIdentifiers(user);

  if (task.assignedBy) {
    const creator = normalizeText(task.assignedBy);
    if (matchesUserIdentifier(creator, identifiers)) {
      return true;
    }
  }

  const parts = task.assignee
    .split(",")
    .map(normalizeText)
    .filter(Boolean);

  return parts.some((part) => matchesUserIdentifier(part, identifiers));
}
