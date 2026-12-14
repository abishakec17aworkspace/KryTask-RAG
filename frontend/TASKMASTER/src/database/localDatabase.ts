
import * as SQLite from "expo-sqlite";

let database: SQLite.SQLiteDatabase | null = null;

let initializationPromise: Promise<SQLite.SQLiteDatabase> | null = null;

// ============================================
// OPEN DATABASE
// ============================================

async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (database) {
    return database;
  }

  database = await SQLite.openDatabaseAsync("kry_task.db");

  return database;
}

// ============================================
// INITIALIZE DATABASE TABLES
// ============================================

export async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    const db = await openDatabase();

    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
    `);

    // ========================================
    // TASKS TABLE
    // ========================================

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        task_date TEXT NOT NULL,
        start_time TEXT,
        end_time TEXT,
        priority TEXT NOT NULL DEFAULT 'medium',
        category TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'pending',
        is_deleted INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_tasks_user_date
      ON tasks(user_id, task_date);

      CREATE INDEX IF NOT EXISTS idx_tasks_sync_status
      ON tasks(sync_status);
    `);

    // ========================================
    // SYNC QUEUE TABLE
    // ========================================

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        payload TEXT,
        created_at TEXT NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_sync_queue_user
      ON sync_queue(user_id);

      CREATE INDEX IF NOT EXISTS idx_sync_queue_task
      ON sync_queue(task_id);
    `);

    // ========================================
    // NOTIFICATIONS TABLE
    // ========================================

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY NOT NULL,
        task_id TEXT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'reminder',
        created_at TEXT NOT NULL,
        scheduled_at TEXT,
        is_dismissed INTEGER NOT NULL DEFAULT 0,
        native_notification_id TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_notifications_created
      ON notifications(created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_notifications_task
      ON notifications(task_id);

      CREATE INDEX IF NOT EXISTS idx_notifications_dismissed
      ON notifications(is_dismissed);
    `);

    console.log("LOCAL DATABASE INITIALIZED SUCCESSFULLY");

    return db;
  })();

  try {
    return await initializationPromise;
  } catch (error) {
    console.error("DATABASE INITIALIZATION ERROR:", error);

    initializationPromise = null;
    database = null;

    throw error;
  }
}

// ============================================
// GET DATABASE
// ============================================

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  return initializeDatabase();
}

// ============================================
// RESET ALL LOCAL APP DATA
// ============================================

export async function resetLocalAppData(): Promise<void> {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM sync_queue");
    await db.runAsync("DELETE FROM notifications");
    await db.runAsync("DELETE FROM tasks");
  });

  console.log("ALL LOCAL APP DATA RESET SUCCESSFULLY");
}

// ============================================
// CLEAR DATA FOR ONE USER
// ============================================

export async function clearLocalUserData(
  userId: string
): Promise<void> {
  if (!userId || !userId.trim()) {
    throw new Error("A valid user ID is required.");
  }

  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "DELETE FROM sync_queue WHERE user_id = ?",
      userId
    );

    await db.runAsync(
      `DELETE FROM notifications
       WHERE task_id IN (
         SELECT id FROM tasks WHERE user_id = ?
       )`,
      userId
    );

    await db.runAsync(
      "DELETE FROM tasks WHERE user_id = ?",
      userId
    );
  });

  console.log("LOCAL USER DATA CLEARED:", userId);
}
