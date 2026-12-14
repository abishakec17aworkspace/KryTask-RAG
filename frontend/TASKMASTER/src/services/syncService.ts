
import * as SecureStore from "expo-secure-store";
import { getDatabase } from "@/database/localDatabase";
import API_BASE_URL from "@/services/api";

type TaskPriority = "low" | "medium" | "high" | "urgent";

interface SyncQueueItem {
  id: number;
  task_id: string;
  user_id: string;
  operation: "create" | "update" | "delete";
  payload: string | null;
  created_at: string;
  retry_count: number;
}

interface LocalTask {
  id: string;
  user_id: string;
  server_id: string | null;
  title: string;
  description: string | null;
  task_date: string;
  start_time: string | null;
  end_time: string | null;
  priority: TaskPriority;
  category: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  sync_status: string;
  is_deleted: number;
}

interface ServerTask {
  id: string;
  user_id?: string;
  title: string;
  description?: string | null;
  task_date: string;
  start_time?: string | null;
  end_time?: string | null;
  priority?: TaskPriority;
  category?: string | null;
  status?: string;
  created_at?: string;
  updated_at?: string;
}

interface CreateTaskPayload {
  title: string;
  description: string | null;
  task_date: string;
  start_time: string | null;
  end_time: string | null;
  priority: TaskPriority;
  category: string | null;
}

interface BulkTaskResponse {
  message?: string;
  total_created?: number;
  tasks: ServerTask[];
}

interface SyncResult {
  uploaded: number;
  downloaded: number;
  updated: number;
  deleted: number;
  remaining: number;
  message: string;
}

interface PullResult {
  downloaded: number;
  updated: number;
  restored: number;
}

let isSyncing = false;

const getAuthHeaders = async (): Promise<Record<string, string>> => {
  const token = await SecureStore.getItemAsync("access_token");

  if (!token) {
    throw new Error("Authentication token not found. Please log in again.");
  }

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
};

const parseResponse = async (response: Response): Promise<any> => {
  const responseText = await response.text();

  let data: any = {};

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { detail: responseText };
    }
  }

  if (!response.ok) {
    let message = data?.detail || data?.message || "Request failed.";

    if (Array.isArray(message)) {
      message = message
        .map((item: any) => item.msg || JSON.stringify(item))
        .join(", ");
    }

    throw new Error(
      typeof message === "string" ? message : JSON.stringify(message)
    );
  }

  return data;
};

const ensureServerIdColumn = async (db: any): Promise<void> => {
  const columns = await db.getAllAsync("PRAGMA table_info(tasks)");

  const hasServerId = columns.some(
    (column: any) => column.name === "server_id"
  );

  if (!hasServerId) {
    await db.execAsync("ALTER TABLE tasks ADD COLUMN server_id TEXT");
  }
};

const convertToApiPayload = (
  task: LocalTask
): CreateTaskPayload => ({
  title: task.title,
  description: task.description ?? null,
  task_date: task.task_date,
  start_time: task.start_time ?? null,
  end_time: task.end_time ?? null,
  priority: task.priority,
  category: task.category ?? null,
});

const normalizeServerTask = (
  task: ServerTask,
  userId: string
) => ({
  server_id: String(task.id),
  user_id: task.user_id || userId,
  title: task.title,
  description: task.description ?? null,
  task_date: task.task_date,
  start_time: task.start_time ?? null,
  end_time: task.end_time ?? null,
  priority: task.priority || "medium",
  category: task.category ?? null,
  status: task.status || "pending",
  created_at: task.created_at || new Date().toISOString(),
  updated_at: task.updated_at || new Date().toISOString(),
});

const fetchServerTasks = async (): Promise<ServerTask[]> => {
  const response = await fetch(`${API_BASE_URL}/tasks`, {
    method: "GET",
    headers: await getAuthHeaders(),
  });

  const result = await parseResponse(response);

  const serverTasks: ServerTask[] = Array.isArray(result)
    ? result
    : Array.isArray(result?.tasks)
      ? result.tasks
      : [];

  if (!Array.isArray(serverTasks)) {
    throw new Error("Invalid task list returned by the server.");
  }

  return serverTasks;
};

const getPendingCreateTasks = async (
  db: any,
  userId: string
): Promise<{ queue: SyncQueueItem; task: LocalTask }[]> => {
  const rows = await db.getAllAsync(
    `SELECT
       q.id AS queue_id,
       q.task_id,
       q.user_id,
       q.operation,
       q.payload,
       q.created_at AS queue_created_at,
       q.retry_count,
       t.id,
       t.server_id,
       t.title,
       t.description,
       t.task_date,
       t.start_time,
       t.end_time,
       t.priority,
       t.category,
       t.status,
       t.created_at,
       t.updated_at,
       t.sync_status,
       t.is_deleted
     FROM sync_queue q
     INNER JOIN tasks t ON t.id = q.task_id
     WHERE q.user_id = ?
       AND q.operation = 'create'
       AND t.is_deleted = 0
       AND t.server_id IS NULL
     ORDER BY q.id ASC`,
    [userId]
  );

  return rows.map((row: any) => ({
    queue: {
      id: row.queue_id,
      task_id: row.task_id,
      user_id: row.user_id,
      operation: row.operation,
      payload: row.payload,
      created_at: row.queue_created_at,
      retry_count: row.retry_count,
    },
    task: {
      id: row.id,
      user_id: row.user_id,
      server_id: row.server_id,
      title: row.title,
      description: row.description,
      task_date: row.task_date,
      start_time: row.start_time,
      end_time: row.end_time,
      priority: row.priority,
      category: row.category,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
      sync_status: row.sync_status,
      is_deleted: row.is_deleted,
    },
  }));
};

const syncPendingCreates = async (
  db: any,
  userId: string
): Promise<number> => {
  const pending = await getPendingCreateTasks(db, userId);

  if (pending.length === 0) return 0;

  const tasks = pending.map((item) =>
    convertToApiPayload(item.task)
  );

  const response = await fetch(`${API_BASE_URL}/tasks/bulk`, {
    method: "POST",
    headers: await getAuthHeaders(),
    body: JSON.stringify({ tasks }),
  });

  const result = (await parseResponse(response)) as BulkTaskResponse;

  if (!Array.isArray(result.tasks)) {
    throw new Error("Bulk create response must contain a tasks array.");
  }

  if (result.tasks.length !== pending.length) {
    throw new Error(
      `Expected ${pending.length} created tasks but received ${result.tasks.length}.`
    );
  }

  let uploaded = 0;

  for (let index = 0; index < pending.length; index++) {
    const localItem = pending[index];
    const serverTask = result.tasks[index];

    if (!serverTask?.id) {
      throw new Error(
        `Server did not return an ID for task ${localItem.task.title}.`
      );
    }

    await db.runAsync(
      `UPDATE tasks
       SET server_id = ?,
           sync_status = 'synced',
           updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        String(serverTask.id),
        new Date().toISOString(),
        localItem.task.id,
        userId,
      ]
    );

    await db.runAsync(
      `DELETE FROM sync_queue WHERE id = ?`,
      [localItem.queue.id]
    );

    uploaded++;
  }

  return uploaded;
};

const getPendingQueueItems = async (
  db: any,
  userId: string,
  operation: "update" | "delete"
): Promise<SyncQueueItem[]> => {
  return db.getAllAsync(
    `SELECT *
     FROM sync_queue
     WHERE user_id = ?
       AND operation = ?
     ORDER BY id ASC`,
    [userId, operation]
  );
};

const syncPendingUpdates = async (
  db: any,
  userId: string
): Promise<number> => {
  const pending = await getPendingQueueItems(db, userId, "update");

  let synced = 0;

  for (const item of pending) {
    try {
      const task = (await db.getFirstAsync(
        `SELECT *
         FROM tasks
         WHERE id = ? AND user_id = ?`,
        [item.task_id, userId]
      )) as LocalTask | null;

      if (!task || !task.server_id || task.is_deleted) {
        continue;
      }

      const payload = item.payload ? JSON.parse(item.payload) : {};

      const response = await fetch(
        `${API_BASE_URL}/tasks/${task.server_id}`,
        {
          method: "PUT",
          headers: await getAuthHeaders(),
          body: JSON.stringify(payload),
        }
      );

      await parseResponse(response);

      await db.runAsync(
        `DELETE FROM sync_queue WHERE id = ?`,
        [item.id]
      );

      const remaining = await db.getFirstAsync(
        `SELECT COUNT(*) AS count
         FROM sync_queue
         WHERE task_id = ?`,
        [task.id]
      );

      if (Number(remaining?.count ?? 0) === 0) {
        await db.runAsync(
          `UPDATE tasks
           SET sync_status = 'synced'
           WHERE id = ?`,
          [task.id]
        );
      }

      synced++;
    } catch (error) {
      console.log("TASK UPDATE SYNC FAILED:", error);

      await db.runAsync(
        `UPDATE sync_queue
         SET retry_count = retry_count + 1
         WHERE id = ?`,
        [item.id]
      );
    }
  }

  return synced;
};

/**
 * Legacy delete queue cleanup.
 *
 * IMPORTANT:
 * Local deletion must never delete the Supabase record.
 * This function only removes old queued delete operations.
 */
const clearPendingDeletes = async (
  db: any,
  userId: string
): Promise<number> => {
  const result = await db.runAsync(
    `DELETE FROM sync_queue
     WHERE user_id = ?
       AND operation = 'delete'`,
    [userId]
  );

  return Number(result?.changes ?? 0);
};

/**
 * Pull cloud tasks into SQLite.
 *
 * Cloud tasks are the source of truth for deletion.
 * If a cloud task still exists, its local copy is restored.
 * If a task is missing locally, it is downloaded.
 */
const pullServerTasks = async (
  db: any,
  userId: string
): Promise<PullResult> => {
  const serverTasks = await fetchServerTasks();

  let downloaded = 0;
  let updated = 0;
  let restored = 0;

  for (const serverTask of serverTasks) {
    if (
      !serverTask?.id ||
      !serverTask?.title ||
      !serverTask?.task_date
    ) {
      console.log("SKIPPING INVALID SERVER TASK:", serverTask);
      continue;
    }

    // Only process tasks belonging to the authenticated user.
    if (
      serverTask.user_id &&
      String(serverTask.user_id) !== String(userId)
    ) {
      continue;
    }

    const remote = normalizeServerTask(serverTask, userId);

    const localTask = (await db.getFirstAsync(
      `SELECT *
       FROM tasks
       WHERE user_id = ? AND server_id = ?
       LIMIT 1`,
      [userId, remote.server_id]
    )) as LocalTask | null;

    if (localTask) {
      const pendingChanges = await db.getFirstAsync(
        `SELECT COUNT(*) AS count
         FROM sync_queue
         WHERE task_id = ?
           AND user_id = ?
           AND operation != 'delete'`,
        [localTask.id, userId]
      );

      const wasDeletedLocally =
        Number(localTask.is_deleted) === 1;

      // Clear old deletion instructions for cloud tasks
      // that still exist on the server.
      await db.runAsync(
        `DELETE FROM sync_queue
         WHERE task_id = ?
           AND user_id = ?
           AND operation = 'delete'`,
        [localTask.id, userId]
      );

      // Preserve pending local creates and updates.
      if (
        Number(pendingChanges?.count ?? 0) > 0 ||
        localTask.sync_status === "pending"
      ) {
        // If the task was only soft-deleted locally,
        // reactivate it without overwriting pending edits.
        if (wasDeletedLocally) {
          await db.runAsync(
            `UPDATE tasks
             SET is_deleted = 0,
                 sync_status = 'synced'
             WHERE id = ? AND user_id = ?`,
            [localTask.id, userId]
          );

          restored++;
        }

        continue;
      }

      // Restore or update the local copy from cloud data.
      await db.runAsync(
        `UPDATE tasks
         SET title = ?,
             description = ?,
             task_date = ?,
             start_time = ?,
             end_time = ?,
             priority = ?,
             category = ?,
             status = ?,
             created_at = ?,
             updated_at = ?,
             sync_status = 'synced',
             is_deleted = 0
         WHERE id = ? AND user_id = ?`,
        [
          remote.title,
          remote.description,
          remote.task_date,
          remote.start_time,
          remote.end_time,
          remote.priority,
          remote.category,
          remote.status,
          remote.created_at,
          remote.updated_at,
          localTask.id,
          userId,
        ]
      );

      if (wasDeletedLocally) {
        restored++;
      } else {
        updated++;
      }

      continue;
    }

    // The task exists in the cloud but is missing locally.
    // Recreate its local SQLite copy.
    const localId = `server:${remote.server_id}`;

    await db.runAsync(
      `INSERT OR IGNORE INTO tasks (
         id,
         user_id,
         server_id,
         title,
         description,
         task_date,
         start_time,
         end_time,
         priority,
         category,
         status,
         created_at,
         updated_at,
         sync_status,
         is_deleted
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', 0)`,
      [
        localId,
        userId,
        remote.server_id,
        remote.title,
        remote.description,
        remote.task_date,
        remote.start_time,
        remote.end_time,
        remote.priority,
        remote.category,
        remote.status,
        remote.created_at,
        remote.updated_at,
      ]
    );

    downloaded++;
  }

  return {
    downloaded,
    updated,
    restored,
  };
};

/**
 * Restore cloud tasks into local SQLite.
 *
 * This function only downloads and restores tasks.
 * It never creates or deletes cloud tasks.
 */
export const restoreTasksFromServer = async (
  userId: string
): Promise<{
  downloaded: number;
  updated: number;
  restored: number;
  total: number;
  message: string;
}> => {
  if (!userId) {
    throw new Error("User ID is required.");
  }

  if (isSyncing) {
    throw new Error(
      "Synchronization is already running. Please try again shortly."
    );
  }

  isSyncing = true;

  try {
    const db = await getDatabase();

    await ensureServerIdColumn(db);

    // Remove old local deletion instructions.
    await clearPendingDeletes(db, userId);

    const result = await pullServerTasks(db, userId);

    const total =
      result.downloaded + result.updated + result.restored;

    console.log("CLOUD TASK RESTORATION COMPLETED:", result);

    return {
      ...result,
      total,
      message: "Cloud tasks restored successfully.",
    };
  } catch (error) {
    console.error("RESTORE TASKS ERROR:", error);
    throw error;
  } finally {
    isSyncing = false;
  }
};

/**
 * Main synchronization function.
 *
 * 1. Clear old cloud deletion instructions.
 * 2. Upload pending local creations.
 * 3. Upload pending local updates.
 * 4. Download and restore cloud tasks.
 */
export const syncPendingTasks = async (
  userId: string
): Promise<SyncResult> => {
  if (!userId) {
    throw new Error("User ID is required.");
  }

  if (isSyncing) {
    return {
      uploaded: 0,
      downloaded: 0,
      updated: 0,
      deleted: 0,
      remaining: await getPendingCount(userId),
      message: "Synchronization is already running.",
    };
  }

  isSyncing = true;

  try {
    const db = await getDatabase();

    await ensureServerIdColumn(db);

    // Never send local deletions to Supabase.
    await clearPendingDeletes(db, userId);

    // Upload locally created tasks.
    const uploaded = await syncPendingCreates(db, userId);

    // Upload locally updated tasks.
    const updatedFromQueue = await syncPendingUpdates(db, userId);

    // Download and restore cloud tasks.
    const pullResult = await pullServerTasks(db, userId);

    const remaining = await getPendingCount(userId);

    return {
      uploaded,
      downloaded: pullResult.downloaded,
      updated: updatedFromQueue + pullResult.updated,
      deleted: 0,
      remaining,
      message: "Synchronization completed.",
    };
  } finally {
    isSyncing = false;
  }
};

/**
 * Delete a task ONLY from local SQLite.
 *
 * The corresponding Supabase task is preserved.
 * The next synchronization downloads it again.
 */
export const queueTaskDeletion = async (
  localTaskId: string,
  userId: string
): Promise<void> => {
  if (!localTaskId || !userId) {
    throw new Error("Task ID and User ID are required.");
  }

  const db = await getDatabase();

  await ensureServerIdColumn(db);

  await db.withTransactionAsync(async () => {
    // Remove all queued operations for this local task.
    await db.runAsync(
      `DELETE FROM sync_queue
       WHERE task_id = ? AND user_id = ?`,
      [localTaskId, userId]
    );

    // Remove its local notifications.
    await db.runAsync(
      `DELETE FROM notifications
       WHERE task_id = ? AND user_id = ?`,
      [localTaskId, userId]
    );

    // Delete only the local SQLite row.
    await db.runAsync(
      `DELETE FROM tasks
       WHERE id = ? AND user_id = ?`,
      [localTaskId, userId]
    );
  });

  console.log(
    "TASK DELETED LOCALLY. CLOUD TASK PRESERVED:",
    localTaskId
  );
};

export const getPendingCount = async (
  userId: string
): Promise<number> => {
  const db = await getDatabase();

  const result = await db.getFirstAsync(
    `SELECT COUNT(*) AS count
     FROM sync_queue
     WHERE user_id = ?
       AND operation != 'delete'`,
    [userId]
  );

  return Number(result?.count ?? 0);
};
