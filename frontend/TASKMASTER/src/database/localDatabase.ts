
import * as SQLite from "expo-sqlite";

const DATABASE_NAME = "kry_task.db";

let databaseInstance: SQLite.SQLiteDatabase | null = null;
let initializationPromise: Promise<SQLite.SQLiteDatabase> | null = null;

// --------------------------------------------------
// OPEN DATABASE
// --------------------------------------------------

const openDatabase = async (): Promise<SQLite.SQLiteDatabase> => {
  if (databaseInstance) {
    return databaseInstance;
  }

  databaseInstance = await SQLite.openDatabaseAsync(DATABASE_NAME);

  return databaseInstance;
};

// --------------------------------------------------
// CHECK COLUMN
// --------------------------------------------------

const hasColumn = async (
  db: SQLite.SQLiteDatabase,
  tableName: string,
  columnName: string
): Promise<boolean> => {
  const columns = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(${tableName})`
  );

  return columns.some((column) => column.name === columnName);
};

// --------------------------------------------------
// ADD MISSING COLUMN
// --------------------------------------------------

const addColumnIfMissing = async (
  db: SQLite.SQLiteDatabase,
  tableName: string,
  columnName: string,
  definition: string
): Promise<void> => {
  const exists = await hasColumn(db, tableName, columnName);

  if (!exists) {
    console.log(
      `DATABASE MIGRATION: Adding ${tableName}.${columnName}`
    );

    await db.execAsync(
      `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`
    );
  }
};

// --------------------------------------------------
// INITIALIZE DATABASE
// --------------------------------------------------

export const initializeDatabase = async (): Promise<SQLite.SQLiteDatabase> => {
  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    const db = await openDatabase();

    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        server_id TEXT,
        title TEXT NOT NULL,
        description TEXT,
        task_date TEXT NOT NULL,
        start_time TEXT,
        end_time TEXT,
        priority TEXT NOT NULL DEFAULT 'medium',
        category TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        sync_status TEXT NOT NULL DEFAULT 'pending',
        is_deleted INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        payload TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        retry_count INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY NOT NULL,
        task_id TEXT,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT,
        scheduled_at TEXT,
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (task_id)
          REFERENCES tasks(id)
          ON DELETE CASCADE
      );
    `);

    // =========================================
    // TASK TABLE MIGRATIONS
    // =========================================

    await addColumnIfMissing(db, "tasks", "server_id", "TEXT");

    await addColumnIfMissing(
      db,
      "tasks",
      "sync_status",
      "TEXT NOT NULL DEFAULT 'pending'"
    );

    await addColumnIfMissing(
      db,
      "tasks",
      "is_deleted",
      "INTEGER NOT NULL DEFAULT 0"
    );

    // =========================================
    // SYNC QUEUE MIGRATIONS
    // =========================================

    await addColumnIfMissing(db, "sync_queue", "task_id", "TEXT");

    await addColumnIfMissing(db, "sync_queue", "user_id", "TEXT");

    await addColumnIfMissing(
      db,
      "sync_queue",
      "operation",
      "TEXT NOT NULL DEFAULT 'create'"
    );

    await addColumnIfMissing(db, "sync_queue", "payload", "TEXT");

    await addColumnIfMissing(db, "sync_queue", "created_at", "TEXT");

    await addColumnIfMissing(
      db,
      "sync_queue",
      "retry_count",
      "INTEGER NOT NULL DEFAULT 0"
    );

    // Populate missing timestamps in old queue records.
    await db.runAsync(`
      UPDATE sync_queue
      SET created_at = CURRENT_TIMESTAMP
      WHERE created_at IS NULL
    `);

    // =========================================
    // NOTIFICATION MIGRATIONS
    // =========================================

    await addColumnIfMissing(
      db,
      "notifications",
      "task_id",
      "TEXT"
    );

    await addColumnIfMissing(
      db,
      "notifications",
      "user_id",
      "TEXT"
    );

    await addColumnIfMissing(
      db,
      "notifications",
      "title",
      "TEXT"
    );

    await addColumnIfMissing(
      db,
      "notifications",
      "message",
      "TEXT"
    );

    await addColumnIfMissing(
      db,
      "notifications",
      "scheduled_at",
      "TEXT"
    );

    await addColumnIfMissing(
      db,
      "notifications",
      "is_read",
      "INTEGER NOT NULL DEFAULT 0"
    );

    await addColumnIfMissing(
      db,
      "notifications",
      "created_at",
      "TEXT"
    );

    await db.runAsync(`
      UPDATE notifications
      SET created_at = CURRENT_TIMESTAMP
      WHERE created_at IS NULL
    `);

    // =========================================
    // INDEXES
    // =========================================

    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_tasks_user_date
      ON tasks(user_id, task_date);

      CREATE INDEX IF NOT EXISTS idx_tasks_sync_status
      ON tasks(sync_status);

      CREATE INDEX IF NOT EXISTS idx_tasks_deleted
      ON tasks(is_deleted);

      CREATE INDEX IF NOT EXISTS idx_tasks_server_id
      ON tasks(server_id);

      CREATE INDEX IF NOT EXISTS idx_tasks_user_server
      ON tasks(user_id, server_id);

      CREATE INDEX IF NOT EXISTS idx_sync_queue_user
      ON sync_queue(user_id);

      CREATE INDEX IF NOT EXISTS idx_sync_queue_task
      ON sync_queue(task_id);

      CREATE INDEX IF NOT EXISTS idx_sync_queue_operation
      ON sync_queue(operation);

      CREATE INDEX IF NOT EXISTS idx_notifications_user
      ON notifications(user_id);

      CREATE INDEX IF NOT EXISTS idx_notifications_task
      ON notifications(task_id);

      CREATE INDEX IF NOT EXISTS idx_notifications_scheduled
      ON notifications(scheduled_at);
    `);

    // =========================================
    // DATABASE VERIFICATION
    // =========================================

    const queueColumns = await db.getAllAsync<{
      name: string;
      type: string;
    }>("PRAGMA table_info(sync_queue)");

    console.log("SYNC QUEUE DATABASE COLUMNS:", queueColumns);

    const taskCount = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM tasks"
    );

    const queueCount = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM sync_queue"
    );

    console.log("LOCAL TASK COUNT:", taskCount?.count ?? 0);
    console.log("SYNC QUEUE COUNT:", queueCount?.count ?? 0);

    console.log("KRY-TASK LOCAL DATABASE INITIALIZED SUCCESSFULLY");

    return db;
  })();

  try {
    return await initializationPromise;
  } catch (error) {
    console.error("DATABASE INITIALIZATION FAILED:", error);

    initializationPromise = null;
    databaseInstance = null;

    throw error;
  }
};

// --------------------------------------------------
// GET DATABASE
// --------------------------------------------------

export const getDatabase = async (): Promise<SQLite.SQLiteDatabase> => {
  return initializeDatabase();
};

// --------------------------------------------------
// CLEAR ONE USER'S LOCAL DATA
// --------------------------------------------------

export const clearLocalUserData = async (
  userId: string
): Promise<void> => {
  if (!userId) {
    throw new Error("User ID is required.");
  }

  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "DELETE FROM notifications WHERE user_id = ?",
      [userId]
    );

    await db.runAsync(
      "DELETE FROM sync_queue WHERE user_id = ?",
      [userId]
    );

    await db.runAsync(
      "DELETE FROM tasks WHERE user_id = ?",
      [userId]
    );
  });

  console.log("LOCAL USER DATA CLEARED:", userId);
};

// --------------------------------------------------
// RESET ENTIRE LOCAL DATABASE DATA
// --------------------------------------------------

export const resetLocalAppData = async (): Promise<void> => {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM notifications");
    await db.runAsync("DELETE FROM sync_queue");
    await db.runAsync("DELETE FROM tasks");
  });

  console.log("ALL KRY-TASK LOCAL DATA CLEARED");
};

// --------------------------------------------------
// CLOSE DATABASE
// --------------------------------------------------

export const closeDatabase = async (): Promise<void> => {
  if (databaseInstance) {
    await databaseInstance.closeAsync();

    databaseInstance = null;
    initializationPromise = null;
  }
};
