
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { getDatabase } from "@/database/localDatabase";

// =====================================================
// TYPES
// =====================================================

export type NotificationType =
  | "reminder"
  | "created"
  | "completed"
  | "deadline"
  | "priority";

export interface LocalNotification {
  id: string;
  user_id: string | null;
  task_id: string | null;
  title: string;
  message: string;
  type: NotificationType;
  created_at: string;
  scheduled_at: string | null;
  is_dismissed: number;
  is_delivered: number;
  native_notification_id: string | null;
}

export interface CreateNotification {
  task_id?: string | null;
  title: string;
  message: string;
  type: NotificationType;
  scheduled_at?: string | null;
}

interface ReminderTask {
  id: string;
  title: string;
  task_date: string;
  start_time: string;
}

// =====================================================
// CONSTANTS
// =====================================================

const ANDROID_CHANNEL_ID = "kry-task-reminders";

const NOTIFICATION_SETTING_PREFIX = "kry_notifications_enabled_";

let initializationPromise: Promise<void> | null = null;
let channelInitialized = false;

// =====================================================
// NOTIFICATION HANDLER
// =====================================================

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch (error) {
  console.warn("NOTIFICATION HANDLER SETUP ERROR:", error);
}

// =====================================================
// DATABASE INITIALIZATION AND MIGRATION
// =====================================================

export async function initializeNotifications(): Promise<void> {
  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    const db = await getDatabase();

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT,
        task_id TEXT,
        title TEXT NOT NULL,
        message TEXT,
        type TEXT NOT NULL,
        created_at TEXT NOT NULL,
        scheduled_at TEXT,
        is_dismissed INTEGER DEFAULT 0,
        is_delivered INTEGER DEFAULT 1,
        native_notification_id TEXT
      );
    `);

    const columns = await db.getAllAsync<{ name: string }>(
      "PRAGMA table_info(notifications)"
    );

    const existingColumns = columns.map((column) => column.name);

    const migrations: [string, string][] = [
      ["user_id", "ALTER TABLE notifications ADD COLUMN user_id TEXT"],
      ["task_id", "ALTER TABLE notifications ADD COLUMN task_id TEXT"],
      ["title", "ALTER TABLE notifications ADD COLUMN title TEXT"],
      ["message", "ALTER TABLE notifications ADD COLUMN message TEXT"],
      ["type", "ALTER TABLE notifications ADD COLUMN type TEXT"],
      ["created_at", "ALTER TABLE notifications ADD COLUMN created_at TEXT"],
      ["scheduled_at", "ALTER TABLE notifications ADD COLUMN scheduled_at TEXT"],
      ["is_dismissed", "ALTER TABLE notifications ADD COLUMN is_dismissed INTEGER DEFAULT 0"],
      ["is_delivered", "ALTER TABLE notifications ADD COLUMN is_delivered INTEGER DEFAULT 1"],
      ["native_notification_id", "ALTER TABLE notifications ADD COLUMN native_notification_id TEXT"],
    ];

    for (const [column, sql] of migrations) {
      if (!existingColumns.includes(column)) {
        await db.execAsync(sql);
      }
    }

    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_notifications_user
      ON notifications(user_id);

      CREATE INDEX IF NOT EXISTS idx_notifications_task
      ON notifications(task_id);
    `);

    console.log("LOCAL NOTIFICATIONS DATABASE INITIALIZED");
  })();

  try {
    await initializationPromise;
  } catch (error) {
    initializationPromise = null;
    console.error("NOTIFICATION DATABASE INITIALIZATION ERROR:", error);
    throw error;
  }
}

// =====================================================
// NOTIFICATION PREFERENCE
// =====================================================

function getPreferenceKey(userId: string): string {
  return `${NOTIFICATION_SETTING_PREFIX}${userId}`;
}

export async function getNotificationsEnabled(
  userId: string
): Promise<boolean> {
  if (!userId) {
    return false;
  }

  try {
    const value = await SecureStore.getItemAsync(
      getPreferenceKey(userId)
    );

    // Notifications are enabled by default for existing users.
    return value !== "false";
  } catch (error) {
    console.error("GET NOTIFICATION PREFERENCE ERROR:", error);
    return false;
  }
}

// =====================================================
// PERMISSION
// =====================================================

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const currentPermission =
      await Notifications.getPermissionsAsync();

    if (currentPermission.granted) {
      return true;
    }

    const requestedPermission =
      await Notifications.requestPermissionsAsync();

    return requestedPermission.granted;
  } catch (error) {
    console.error("NOTIFICATION PERMISSION ERROR:", error);
    return false;
  }
}

// =====================================================
// ANDROID CHANNEL INITIALIZATION
// =====================================================

export async function initializeNotificationChannel(): Promise<boolean> {
  if (Platform.OS !== "android") {
    return true;
  }

  if (channelInitialized) {
    return true;
  }

  try {
    await Notifications.setNotificationChannelAsync(
      ANDROID_CHANNEL_ID,
      {
        name: "Kry-Task Reminders",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#F04452",
        sound: "default",
      }
    );

    channelInitialized = true;

    console.log("ANDROID NOTIFICATION CHANNEL INITIALIZED");

    return true;
  } catch (error) {
    console.warn("ANDROID CHANNEL INITIALIZATION FAILED:", error);
    return false;
  }
}

// =====================================================
// SAVE LOCAL NOTIFICATION
// =====================================================

export async function saveLocalNotification(
  userId: string,
  data: CreateNotification,
  nativeNotificationId: string | null = null,
  isDelivered: number = 1
): Promise<string> {
  if (!userId) {
    throw new Error("User ID is required to save notification.");
  }

  await initializeNotifications();

  const db = await getDatabase();

  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  await db.runAsync(
    `
      INSERT INTO notifications (
        id,
        user_id,
        task_id,
        title,
        message,
        type,
        created_at,
        scheduled_at,
        is_dismissed,
        is_delivered,
        native_notification_id
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `,
    [
      id,
      userId,
      data.task_id ?? null,
      data.title,
      data.message,
      data.type,
      new Date().toISOString(),
      data.scheduled_at ?? null,
      isDelivered,
      nativeNotificationId,
    ]
  );

  return id;
}

// =====================================================
// SHOW IMMEDIATE PHONE NOTIFICATION
// =====================================================

export async function showLocalPhoneNotification(
  userId: string,
  data: CreateNotification
): Promise<string | null> {
  await initializeNotifications();

  const enabled = await getNotificationsEnabled(userId);

  let nativeId: string | null = null;

  if (enabled) {
    const hasPermission = await requestNotificationPermission();

    if (hasPermission) {
      const channelReady = await initializeNotificationChannel();

      try {
        nativeId = await Notifications.scheduleNotificationAsync({
          content: {
            title: data.title,
            body: data.message,
            sound: "default",
            data: {
              task_id: data.task_id ?? null,
              type: data.type,
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: 1,
            ...(Platform.OS === "android" && channelReady
              ? { channelId: ANDROID_CHANNEL_ID }
              : {}),
          },
        });
      } catch (error) {
        console.error("PHONE NOTIFICATION ERROR:", error);
      }
    }
  }

  // Keep the in-app notification history even when phone notifications
  // are disabled.
  await saveLocalNotification(
    userId,
    data,
    nativeId,
    1
  );

  return nativeId;
}

// =====================================================
// SCHEDULE TASK REMINDER
// =====================================================

export async function scheduleTaskReminder(
  userId: string,
  task: ReminderTask
): Promise<string | null> {
  await initializeNotifications();

  if (!userId || !task.id || !task.task_date || !task.start_time) {
    console.warn("INVALID TASK REMINDER DATA");
    return null;
  }

  const enabled = await getNotificationsEnabled(userId);

  if (!enabled) {
    return null;
  }

  const scheduledDate = new Date(
    `${task.task_date}T${task.start_time}:00`
  );

  if (Number.isNaN(scheduledDate.getTime())) {
    console.warn("INVALID TASK REMINDER DATE");
    return null;
  }

  if (scheduledDate.getTime() <= Date.now()) {
    console.log("TASK REMINDER TIME HAS ALREADY PASSED");
    return null;
  }

  const hasPermission = await requestNotificationPermission();

  if (!hasPermission) {
    return null;
  }

  await cancelTaskReminder(task.id);

  const scheduledAt = scheduledDate.toISOString();

  const channelReady = await initializeNotificationChannel();

  let nativeId: string | null = null;

  try {
    nativeId = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Upcoming Task",
        body: `Your task "${task.title}" is about to start.`,
        sound: "default",
        data: {
          task_id: task.id,
          type: "reminder",
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: scheduledDate,
        ...(Platform.OS === "android" && channelReady
          ? { channelId: ANDROID_CHANNEL_ID }
          : {}),
      },
    });
  } catch (error) {
    console.error("SCHEDULE TASK REMINDER ERROR:", error);
  }

  await saveLocalNotification(
    userId,
    {
      task_id: task.id,
      title: "Upcoming Task",
      message: `Your task "${task.title}" is scheduled to start soon.`,
      type: "reminder",
      scheduled_at: scheduledAt,
    },
    nativeId,
    0
  );

  return nativeId;
}

// =====================================================
// CANCEL TASK REMINDER
// =====================================================

export async function cancelTaskReminder(
  taskId: string
): Promise<void> {
  await initializeNotifications();

  const db = await getDatabase();

  const reminders = await db.getAllAsync<LocalNotification>(
    `
      SELECT *
      FROM notifications
      WHERE task_id = ?
      AND type = 'reminder'
      AND is_dismissed = 0
    `,
    [taskId]
  );

  for (const reminder of reminders) {
    if (reminder.native_notification_id) {
      try {
        await Notifications.cancelScheduledNotificationAsync(
          reminder.native_notification_id
        );
      } catch (error) {
        console.warn("CANCEL REMINDER ERROR:", error);
      }
    }
  }

  await db.runAsync(
    `
      UPDATE notifications
      SET is_dismissed = 1,
          native_notification_id = NULL
      WHERE task_id = ?
      AND type = 'reminder'
    `,
    [taskId]
  );
}

// =====================================================
// ENABLE / DISABLE ALL PHONE NOTIFICATIONS
// =====================================================

export async function setNotificationsEnabled(
  userId: string,
  enabled: boolean
): Promise<boolean> {
  if (!userId) {
    throw new Error("Authenticated user ID is required.");
  }

  await initializeNotifications();

  const db = await getDatabase();

  if (!enabled) {
    await SecureStore.setItemAsync(
      getPreferenceKey(userId),
      "false"
    );

    try {
      // Cancel scheduled phone notifications.
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch (error) {
      console.warn("CANCEL ALL SCHEDULED NOTIFICATIONS ERROR:", error);
    }

    // Dismiss pending reminder entries for this user.
    await db.runAsync(
      `
        UPDATE notifications
        SET is_dismissed = 1,
            native_notification_id = NULL
        WHERE user_id = ?
        AND type = 'reminder'
        AND is_delivered = 0
      `,
      userId
    );

    console.log("PHONE NOTIFICATIONS DISABLED");

    return true;
  }

  // Ask for OS permission before enabling.
  const hasPermission = await requestNotificationPermission();

  if (!hasPermission) {
    return false;
  }

  await SecureStore.setItemAsync(
    getPreferenceKey(userId),
    "true"
  );

  await initializeNotificationChannel();

  // Restore reminders for upcoming pending tasks.
  const tasks = await db.getAllAsync<ReminderTask>(
    `
      SELECT id, title, task_date, start_time
      FROM tasks
      WHERE user_id = ?
      AND status = 'pending'
      AND is_deleted = 0
      AND start_time IS NOT NULL
      ORDER BY task_date ASC, start_time ASC
    `,
    userId
  );

  for (const task of tasks) {
    try {
      await scheduleTaskReminder(userId, task);
    } catch (error) {
      console.warn(
        "RESTORE TASK REMINDER ERROR:",
        task.id,
        error
      );
    }
  }

  console.log("PHONE NOTIFICATIONS ENABLED");

  return true;
}

// =====================================================
// GET LOCAL NOTIFICATIONS
// =====================================================

export async function getLocalNotifications(
  userId: string
): Promise<LocalNotification[]> {
  await initializeNotifications();

  if (!userId) {
    console.warn("USER ID MISSING WHILE LOADING NOTIFICATIONS");
    return [];
  }

  const db = await getDatabase();

  return db.getAllAsync<LocalNotification>(
    `
      SELECT *
      FROM notifications
      WHERE user_id = ?
      AND is_dismissed = 0
      ORDER BY is_delivered DESC, created_at DESC
    `,
    [userId]
  );
}

// =====================================================
// DELETE ONE NOTIFICATION
// =====================================================

export async function deleteLocalNotification(
  notificationId: string,
  userId: string
): Promise<void> {
  await initializeNotifications();

  const db = await getDatabase();

  const notification =
    await db.getFirstAsync<LocalNotification>(
      `
        SELECT *
        FROM notifications
        WHERE id = ?
        AND user_id = ?
      `,
      [notificationId, userId]
    );

  if (!notification) {
    return;
  }

  if (notification.native_notification_id) {
    try {
      await Notifications.cancelScheduledNotificationAsync(
        notification.native_notification_id
      );
    } catch (error) {
      console.warn("DELETE NATIVE NOTIFICATION ERROR:", error);
    }
  }

  await db.runAsync(
    `
      DELETE FROM notifications
      WHERE id = ?
      AND user_id = ?
    `,
    [notificationId, userId]
  );
}

// =====================================================
// CLEAR ALL USER NOTIFICATIONS
// =====================================================

export async function clearLocalNotifications(
  userId: string
): Promise<void> {
  await initializeNotifications();

  if (!userId) {
    return;
  }

  const db = await getDatabase();

  const notifications =
    await db.getAllAsync<LocalNotification>(
      `
        SELECT *
        FROM notifications
        WHERE user_id = ?
      `,
      [userId]
    );

  for (const notification of notifications) {
    if (notification.native_notification_id) {
      try {
        await Notifications.cancelScheduledNotificationAsync(
          notification.native_notification_id
        );
      } catch (error) {
        console.warn("CLEAR NATIVE NOTIFICATION ERROR:", error);
      }
    }
  }

  await db.runAsync(
    `
      DELETE FROM notifications
      WHERE user_id = ?
    `,
    [userId]
  );
}

// =====================================================
// MARK NOTIFICATION AS DELIVERED
// =====================================================

export async function markNotificationDelivered(
  nativeNotificationId: string
): Promise<void> {
  await initializeNotifications();

  const db = await getDatabase();

  await db.runAsync(
    `
      UPDATE notifications
      SET is_delivered = 1
      WHERE native_notification_id = ?
    `,
    [nativeNotificationId]
  );
}
