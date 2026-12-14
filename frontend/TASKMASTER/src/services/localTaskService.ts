
import * as SQLite from "expo-sqlite";
import * as Crypto from "expo-crypto";

import {
  getDatabase,
} from "@/database/localDatabase";

import {
  showLocalPhoneNotification,
  scheduleTaskReminder,
  cancelTaskReminder,
} from "@/services/notificationService";

// ============================================
// TYPES
// ============================================

export type TaskPriority =
  | "low"
  | "medium"
  | "high"
  | "urgent";

export type TaskStatus =
  | "pending"
  | "completed"
  | "failed";

export interface LocalTask {
  id: string;
  user_id: string;

  title: string;
  description: string | null;

  task_date: string;
  start_time: string | null;
  end_time: string | null;

  priority: TaskPriority;
  category: string | null;

  status: TaskStatus;

  created_at: string;
  updated_at: string;

  sync_status: string;
  is_deleted: number;
}

export interface LocalTaskCreate {
  title: string;
  description?: string | null;

  task_date: string;
  start_time?: string | null;
  end_time?: string | null;

  priority?: TaskPriority;
  category?: string | null;
}

export interface LocalTaskUpdate {
  title?: string;
  description?: string | null;

  task_date?: string;
  start_time?: string | null;
  end_time?: string | null;

  priority?: TaskPriority;
  category?: string | null;
  status?: TaskStatus;
}

// ============================================
// NOTIFICATION HELPERS
// ============================================

// Notification failures should never prevent task
// creation, updating, or deletion.

async function safelyNotify(
  userId: string,
  data: {
    taskId?: string | null;
    title: string;
    message: string;
    type: "reminder" | "created" | "completed" | "deadline" | "priority";
  }
): Promise<void> {
  try {
    await showLocalPhoneNotification(userId, data);
  } catch (error) {
    console.warn("LOCAL NOTIFICATION ERROR:", error);
  }
}

async function safelyScheduleReminder(
  userId: string,
  task: LocalTask
): Promise<void> {
  try {
    if (
      task.status !== "pending" ||
      !task.start_time
    ) {
      return;
    }

    await scheduleTaskReminder(userId, {
      id: task.id,
      title: task.title,
      task_date: task.task_date,
      start_time: task.start_time,
    });
  } catch (error) {
    console.warn("TASK REMINDER ERROR:", error);
  }
}

async function safelyCancelReminder(
  taskId: string
): Promise<void> {
  try {
    await cancelTaskReminder(taskId);
  } catch (error) {
    console.warn("CANCEL REMINDER ERROR:", error);
  }
}

// ============================================
// DATE HELPERS
// ============================================

function getIndiaToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function validateTaskDate(taskDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(taskDate)) {
    throw new Error("Task date must use YYYY-MM-DD format.");
  }

  const parsed = new Date(`${taskDate}T00:00:00Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== taskDate
  ) {
    throw new Error("Please enter a valid task date.");
  }

  if (taskDate < getIndiaToday()) {
    throw new Error("Tasks cannot be created or moved to past dates.");
  }
}

function validateTaskTimes(
  startTime?: string | null,
  endTime?: string | null
) {
  if (
    startTime &&
    endTime &&
    endTime <= startTime
  ) {
    throw new Error("End time must be later than start time.");
  }
}

// ============================================
// SYNC QUEUE HELPER
// ============================================

async function addToSyncQueue(
  db: SQLite.SQLiteDatabase,
  taskId: string,
  userId: string,
  operation: "create" | "update" | "delete",
  payload: object | null
) {
  await db.runAsync(
    `INSERT INTO sync_queue (
      task_id,
      user_id,
      operation,
      payload,
      created_at,
      retry_count
    ) VALUES (?, ?, ?, ?, ?, 0)`,
    taskId,
    userId,
    operation,
    payload ? JSON.stringify(payload) : null,
    new Date().toISOString()
  );
}

// ============================================
// CREATE TASK
// ============================================

export async function createLocalTask(
  userId: string,
  task: LocalTaskCreate
): Promise<LocalTask> {
  if (!userId) {
    throw new Error("Authenticated user ID is required.");
  }

  const title = task.title.trim();

  if (!title) {
    throw new Error("Task title is required.");
  }

  validateTaskDate(task.task_date);

  validateTaskTimes(
    task.start_time,
    task.end_time
  );

  const db = await getDatabase();

  const id = Crypto.randomUUID();
  const now = new Date().toISOString();

  const newTask: LocalTask = {
    id,
    user_id: userId,

    title,
    description: task.description ?? null,

    task_date: task.task_date,
    start_time: task.start_time ?? null,
    end_time: task.end_time ?? null,

    priority: task.priority ?? "medium",
    category: task.category ?? null,

    status: "pending",

    created_at: now,
    updated_at: now,

    sync_status: "pending",
    is_deleted: 0,
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO tasks (
        id,
        user_id,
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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      newTask.id,
      newTask.user_id,
      newTask.title,
      newTask.description,
      newTask.task_date,
      newTask.start_time,
      newTask.end_time,
      newTask.priority,
      newTask.category,
      newTask.status,
      newTask.created_at,
      newTask.updated_at,
      newTask.sync_status,
      newTask.is_deleted
    );

    await addToSyncQueue(
      db,
      id,
      userId,
      "create",
      newTask
    );
  });

  // Notify after the task transaction succeeds.
  await safelyNotify(userId, {
    taskId: newTask.id,
    title: "Task Created",
    message: `Your task "${newTask.title}" has been created.`,
    type: "created",
  });

  // Notify separately for high-priority tasks.
  if (
    newTask.priority === "high" ||
    newTask.priority === "urgent"
  ) {
    await safelyNotify(userId, {
      taskId: newTask.id,
      title: newTask.priority === "urgent"
        ? "Urgent Task"
        : "High Priority Task",
      message: `"${newTask.title}" needs your attention.`,
      type: "priority",
    });
  }

  await safelyScheduleReminder(userId, newTask);

  return newTask;
}

// ============================================
// GET ALL TASKS
// ============================================

export async function getLocalTasks(
  userId: string
): Promise<LocalTask[]> {
  const db = await getDatabase();

  return db.getAllAsync<LocalTask>(
    `SELECT * FROM tasks
     WHERE user_id = ?
     AND is_deleted = 0
     ORDER BY task_date ASC, start_time ASC`,
    userId
  );
}

// ============================================
// GET TASK BY ID
// ============================================

export async function getLocalTaskById(
  userId: string,
  taskId: string
): Promise<LocalTask | null> {
  const db = await getDatabase();

  const task = await db.getFirstAsync<LocalTask>(
    `SELECT * FROM tasks
     WHERE id = ?
     AND user_id = ?
     AND is_deleted = 0`,
    taskId,
    userId
  );

  return task ?? null;
}

// ============================================
// GET TASKS BY DATE
// ============================================

export async function getTasksByDate(
  userId: string,
  taskDate: string
): Promise<LocalTask[]> {
  const db = await getDatabase();

  return db.getAllAsync<LocalTask>(
    `SELECT * FROM tasks
     WHERE user_id = ?
     AND task_date = ?
     AND is_deleted = 0
     ORDER BY start_time ASC`,
    userId,
    taskDate
  );
}

// ============================================
// GET TODAY'S TASKS
// ============================================

export async function getTodayTasks(
  userId: string
): Promise<LocalTask[]> {
  return getTasksByDate(
    userId,
    getIndiaToday()
  );
}

// ============================================
// UPDATE TASK
// ============================================

export async function updateLocalTask(
  userId: string,
  taskId: string,
  changes: LocalTaskUpdate
): Promise<LocalTask> {
  const db = await getDatabase();

  const existingTask = await getLocalTaskById(
    userId,
    taskId
  );

  if (!existingTask) {
    throw new Error("Task not found.");
  }

  const updatedTask: LocalTask = {
    ...existingTask,
    ...changes,

    title: changes.title !== undefined
      ? changes.title.trim()
      : existingTask.title,

    updated_at: new Date().toISOString(),
    sync_status: "pending",
  };

  if (!updatedTask.title) {
    throw new Error("Task title is required.");
  }

  // Past tasks can still be completed or edited
  // without changing their scheduled date.
  if (
    changes.task_date !== undefined &&
    changes.task_date !== existingTask.task_date
  ) {
    validateTaskDate(updatedTask.task_date);
  }

  validateTaskTimes(
    updatedTask.start_time,
    updatedTask.end_time
  );

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE tasks SET
        title = ?,
        description = ?,
        task_date = ?,
        start_time = ?,
        end_time = ?,
        priority = ?,
        category = ?,
        status = ?,
        updated_at = ?,
        sync_status = 'pending'
       WHERE id = ?
       AND user_id = ?
       AND is_deleted = 0`,
      updatedTask.title,
      updatedTask.description,
      updatedTask.task_date,
      updatedTask.start_time,
      updatedTask.end_time,
      updatedTask.priority,
      updatedTask.category,
      updatedTask.status,
      updatedTask.updated_at,
      taskId,
      userId
    );

    await addToSyncQueue(
      db,
      taskId,
      userId,
      "update",
      updatedTask
    );
  });

  // ==========================================
  // COMPLETION NOTIFICATION
  // ==========================================

  if (
    existingTask.status !== "completed" &&
    updatedTask.status === "completed"
  ) {
    await safelyCancelReminder(taskId);

    await safelyNotify(userId, {
      taskId,
      title: "Task Completed",
      message: `Great work! "${updatedTask.title}" is completed.`,
      type: "completed",
    });
  }

  // ==========================================
  // PRIORITY NOTIFICATION
  // ==========================================

  const priorityChanged =
    existingTask.priority !== updatedTask.priority;

  if (
    priorityChanged &&
    (
      updatedTask.priority === "high" ||
      updatedTask.priority === "urgent"
    )
  ) {
    await safelyNotify(userId, {
      taskId,
      title: updatedTask.priority === "urgent"
        ? "Urgent Task"
        : "High Priority Task",
      message: `"${updatedTask.title}" has been marked as ${updatedTask.priority} priority.`,
      type: "priority",
    });
  }

  // ==========================================
  // REMINDER RESCHEDULING
  // ==========================================

  const reminderChanged =
    existingTask.task_date !== updatedTask.task_date ||
    existingTask.start_time !== updatedTask.start_time ||
    existingTask.title !== updatedTask.title ||
    existingTask.status !== updatedTask.status;

  if (reminderChanged) {
    await safelyCancelReminder(taskId);

    if (updatedTask.status === "pending") {
      await safelyScheduleReminder(userId, updatedTask);
    }
  }

  return updatedTask;
}

// ============================================
// UPDATE TASK STATUS
// ============================================

export async function updateLocalTaskStatus(
  userId: string,
  taskId: string,
  status: TaskStatus
): Promise<LocalTask> {
  return updateLocalTask(
    userId,
    taskId,
    { status }
  );
}

// ============================================
// DELETE TASK
// ============================================

export async function deleteLocalTask(
  userId: string,
  taskId: string
): Promise<void> {
  const db = await getDatabase();

  const existingTask = await getLocalTaskById(
    userId,
    taskId
  );

  if (!existingTask) {
    throw new Error("Task not found.");
  }

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE tasks
       SET is_deleted = 1,
           sync_status = 'pending',
           updated_at = ?
       WHERE id = ?
       AND user_id = ?`,
      now,
      taskId,
      userId
    );

    await addToSyncQueue(
      db,
      taskId,
      userId,
      "delete",
      null
    );
  });

  // Cancel the OS reminder after deletion.
  await safelyCancelReminder(taskId);
}

// ============================================
// GET PENDING SYNC COUNT
// ============================================

export async function getPendingSyncCount(
  userId: string
): Promise<number> {
  const db = await getDatabase();

  const result = await db.getFirstAsync<{
    total: number;
  }>(
    `SELECT COUNT(*) as total
     FROM sync_queue
     WHERE user_id = ?`,
    userId
  );

  return result?.total ?? 0;
}
