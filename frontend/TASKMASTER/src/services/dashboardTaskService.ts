
import * as SecureStore from "expo-secure-store";
import { jwtDecode } from "jwt-decode";
import { getDatabase } from "../database/localDatabase";

export type DashboardTask = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  task_date: string;
  start_time: string | null;
  end_time: string | null;
  priority: string;
  category: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  sync_status: string;
  is_deleted: number;
};

type TokenPayload = {
  sub?: string;
};

export async function getDashboardTasks(): Promise<DashboardTask[]> {
  const token = await SecureStore.getItemAsync("access_token");

  if (!token) {
    throw new Error("Please log in again.");
  }

  let userId: string;

  try {
    const decoded = jwtDecode<TokenPayload>(token);

    if (!decoded.sub) {
      throw new Error("User ID is missing from your session.");
    }

    userId = decoded.sub;
  } catch {
    throw new Error("Unable to identify your account. Please log in again.");
  }

  const db = await getDatabase();

  const tasks = await db.getAllAsync<DashboardTask>(
    `
      SELECT *
      FROM tasks
      WHERE user_id = ?
        AND is_deleted = 0
      ORDER BY task_date ASC, start_time ASC, created_at ASC
    `,
    [userId]
  );

  return tasks;
}

export function getIndiaDateString(date: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

  return parts;
}

export function parseLocalDate(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);

  return new Date(year, month - 1, day);
}
