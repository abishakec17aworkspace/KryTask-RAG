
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

    // Enable SQLite settings.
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

// Every service calling getDatabase()
// automatically receives an initialized database.

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  return initializeDatabase();
}
