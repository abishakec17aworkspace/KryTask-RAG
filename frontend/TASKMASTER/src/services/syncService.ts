
import * as SQLite from "expo-sqlite";
import * as SecureStore from "expo-secure-store";

import { getDatabase } from "@/database/localDatabase";
import API_BASE_URL from "@/services/api";

// ============================================
// TYPES
// ============================================

type SyncQueueItem = {
  id: number;
  task_id: string;
  user_id: string;
  operation: string;
  payload: string | null;
  created_at: string;
  retry_count: number;
};

type SyncTaskPayload = {
  title: string;
  description: string | null;
  task_date: string;
  start_time: string | null;
  end_time: string | null;
  priority: string;
  category: string | null;
};

type BulkTaskResponse = {
  message: string;
  total_created: number;
  tasks: Array<{
    id: string;
    title: string;
  }>;
};

// ============================================
// AUTHENTICATION HEADERS
// ============================================

async function getAuthHeaders() {
  const token = await SecureStore.getItemAsync("access_token");

  if (!token) {
    throw new Error("Access token not found. Please log in again.");
  }

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

// ============================================
// GET PENDING CREATE OPERATIONS
// ============================================

async function getPendingCreateTasks(
  db: SQLite.SQLiteDatabase,
  userId: string
): Promise<SyncQueueItem[]> {
  return db.getAllAsync<SyncQueueItem>(
    `SELECT *
     FROM sync_queue
     WHERE user_id = ?
     AND operation = 'create'
     ORDER BY id ASC`,
    userId
  );
}

// ============================================
// CONVERT LOCAL TASK TO API PAYLOAD
// ============================================

function convertToApiPayload(
  item: SyncQueueItem
): SyncTaskPayload {
  if (!item.payload) {
    throw new Error(
      `Task ${item.task_id} has no saved payload.`
    );
  }

  const task = JSON.parse(item.payload);

  return {
    title: task.title,
    description: task.description ?? null,
    task_date: task.task_date,
    start_time: task.start_time ?? null,
    end_time: task.end_time ?? null,
    priority: task.priority ?? "medium",
    category: task.category ?? null,
  };
}

// ============================================
// SYNC PENDING TASKS
// ============================================

export async function syncPendingTasks(
  userId: string
): Promise<{
  synced: number;
  remaining: number;
  message: string;
}> {
  if (!userId) {
    throw new Error("User ID is required for synchronization.");
  }

  const db = await getDatabase();

  console.log("=================================");
  console.log("STARTING TASK SYNCHRONIZATION");
  console.log("=================================");

  // 1. Get pending create operations.

  const pendingTasks = await getPendingCreateTasks(
    db,
    userId
  );

  if (pendingTasks.length === 0) {
    console.log("NO PENDING CREATE TASKS");

    return {
      synced: 0,
      remaining: 0,
      message: "No pending tasks to synchronize.",
    };
  }

  console.log(
    "PENDING TASKS FOUND:",
    pendingTasks.length
  );

  // 2. Convert local tasks into backend payloads.

  const apiTasks = pendingTasks.map(convertToApiPayload);

  // 3. Get authentication headers.

  const headers = await getAuthHeaders();

  // 4. Send tasks to FastAPI.

  console.log("SENDING TASKS TO FASTAPI:", apiTasks);

  const response = await fetch(
    `${API_BASE_URL}/tasks/bulk`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        tasks: apiTasks,
      }),
    }
  );

  const responseData = await response.json().catch(() => null);

  if (!response.ok) {
    console.log(
      "TASK SYNCHRONIZATION FAILED:",
      responseData
    );

    throw new Error(
      responseData?.detail ||
      "Unable to synchronize tasks with the server."
    );
  }

  // 5. Validate the backend response before
  // removing anything from the local queue.

  const result = responseData as BulkTaskResponse;

  if (
    result.total_created !== pendingTasks.length ||
    !Array.isArray(result.tasks) ||
    result.tasks.length !== pendingTasks.length
  ) {
    throw new Error(
      "The server response did not confirm all tasks. Local sync queue was retained."
    );
  }

  // 6. Mark local tasks as synchronized and
  // remove their create operations from the queue.

  await db.withTransactionAsync(async () => {
    for (const item of pendingTasks) {
      await db.runAsync(
        `UPDATE tasks
         SET sync_status = 'synced'
         WHERE id = ?
         AND user_id = ?`,
        item.task_id,
        userId
      );

      await db.runAsync(
        `DELETE FROM sync_queue
         WHERE id = ?
         AND user_id = ?`,
        item.id,
        userId
      );
    }
  });

  console.log(
    "TASKS SYNCHRONIZED SUCCESSFULLY:",
    result.total_created
  );

  return {
    synced: result.total_created,
    remaining: await getPendingCount(db, userId),
    message: "Tasks synchronized successfully.",
  };
}

// ============================================
// GET REMAINING QUEUE COUNT
// ============================================

async function getPendingCount(
  db: SQLite.SQLiteDatabase,
  userId: string
): Promise<number> {
  const result = await db.getFirstAsync<{
    total: number;
  }>(
    `SELECT COUNT(*) AS total
     FROM sync_queue
     WHERE user_id = ?`,
    userId
  );

  return result?.total ?? 0;
}
