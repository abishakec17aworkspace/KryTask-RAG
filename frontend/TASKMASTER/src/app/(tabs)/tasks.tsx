
import React, {
  useCallback,
  useMemo,
  useState,
} from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";

import {
  useRouter,
  useFocusEffect,
} from "expo-router";

import * as SecureStore from "expo-secure-store";

import {
  Plus,
  Clock3,
  Flag,
  Check,
  Circle,
  CheckCircle2,
  CalendarDays,
  ListTodo,
  ChevronRight,
} from "lucide-react-native";

import { getDatabase } from "../../database/localDatabase";

import {
  restoreTasksFromServer,
} from "../../services/syncService";

// --------------------------------------------------
// COLORS
// --------------------------------------------------

const COLORS = {
  background: "#101010",
  surface: "#191919",
  surfaceLight: "#222222",
  border: "#303030",
  red: "#F04452",
  redSoft: "#351C20",
  white: "#FFFFFF",
  text: "#E8E8E8",
  muted: "#A1A1AA",
  subtle: "#737373",
};

// --------------------------------------------------
// TYPES
// --------------------------------------------------

type TaskStatus = "pending" | "completed" | "failed";

type TaskPriority = "low" | "medium" | "high" | "urgent";

type Task = {
  id: string;
  user_id: string;
  server_id?: string | null;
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
};

// --------------------------------------------------
// DATE HELPERS
// --------------------------------------------------

const getIndiaToday = (): string => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

const parseDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
};

const formatDate = (value: string) => {
  return parseDate(value).toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const formatShortDate = (value: string) => {
  const date = parseDate(value);

  return {
    day: date.toLocaleDateString("en-US", {
      day: "2-digit",
    }),

    month: date.toLocaleDateString("en-US", {
      month: "short",
    }),

    weekday: date.toLocaleDateString("en-US", {
      weekday: "short",
    }),
  };
};

// --------------------------------------------------
// TIME HELPERS
// --------------------------------------------------

const formatTime = (value: string | null) => {
  if (!value) return "--:--";

  const trimmed = value.trim();

  if (/am|pm/i.test(trimmed)) {
    const [time, period] = trimmed.split(/\s+/);
    const [hours, minutes] = time.split(":");

    return `${hours.padStart(2, "0")}:${minutes} ${period.toUpperCase()}`;
  }

  const [hoursString, minutesString] = trimmed.split(":");

  let hours = Number(hoursString);
  const minutes = minutesString ?? "00";

  if (Number.isNaN(hours)) return trimmed;

  const period = hours >= 12 ? "PM" : "AM";

  hours = hours % 12;

  if (hours === 0) hours = 12;

  return `${String(hours).padStart(2, "0")}:${minutes.slice(0, 2)} ${period}`;
};

const getTimeValue = (value: string | null) => {
  if (!value) return Number.MAX_SAFE_INTEGER;

  const match = value.trim().match(
    /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i
  );

  if (!match) return Number.MAX_SAFE_INTEGER;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3]?.toUpperCase();

  if (period === "PM" && hours !== 12) hours += 12;

  if (period === "AM" && hours === 12) hours = 0;

  return hours * 60 + minutes;
};

// --------------------------------------------------
// AUTH USER ID
// --------------------------------------------------

const getUserId = async (): Promise<string> => {
  const token = await SecureStore.getItemAsync("access_token");

  if (!token) {
    throw new Error("Please log in again.");
  }

  try {
    const payload = token.split(".")[1];

    if (!payload) {
      throw new Error("Invalid access token.");
    }

    const normalized = payload
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const decoded = JSON.parse(
      globalThis.atob(normalized)
    );

    if (!decoded.sub) {
      throw new Error("User ID not found in token.");
    }

    return String(decoded.sub);

  } catch {
    throw new Error(
      "Unable to identify your account. Please log in again."
    );
  }
};

// --------------------------------------------------
// LOAD LOCAL TASKS
// --------------------------------------------------

const getLocalTasks = async (
  userId: string
): Promise<Task[]> => {
  const db = await getDatabase();

  const result = await db.getAllAsync<Task>(
    `
      SELECT *
      FROM tasks
      WHERE user_id = ?
        AND COALESCE(is_deleted, 0) = 0
      ORDER BY task_date ASC, start_time ASC, created_at ASC
    `,
    [userId]
  );

  return result;
};

// --------------------------------------------------
// UPDATE LOCAL TASK STATUS
// --------------------------------------------------

const updateLocalTaskStatus = async (
  userId: string,
  taskId: string,
  status: TaskStatus
) => {
  const db = await getDatabase();

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {

    await db.runAsync(
      `
        UPDATE tasks
        SET status = ?,
            updated_at = ?,
            sync_status = 'pending'
        WHERE id = ?
          AND user_id = ?
      `,
      [status, now, taskId, userId]
    );

    await db.runAsync(
      `
        DELETE FROM sync_queue
        WHERE task_id = ?
          AND user_id = ?
          AND operation = 'update'
      `,
      [taskId, userId]
    );

    await db.runAsync(
      `
        INSERT INTO sync_queue (
          task_id,
          user_id,
          operation,
          payload,
          created_at,
          retry_count
        )
        VALUES (?, ?, ?, ?, ?, 0)
      `,
      [
        taskId,
        userId,
        "update",
        JSON.stringify({ status }),
        now,
      ]
    );

  });
};

// --------------------------------------------------
// PRIORITY COLORS
// --------------------------------------------------

const getPriorityColor = (priority: TaskPriority) => {
  switch (priority?.toLowerCase()) {
    case "urgent":
      return "#FF5964";

    case "high":
      return COLORS.red;

    case "medium":
      return "#E5A0A5";

    default:
      return COLORS.muted;
  }
};

// --------------------------------------------------
// MAIN SCREEN
// --------------------------------------------------

export default function TasksScreen() {
  const router = useRouter();

  const [tasks, setTasks] = useState<Task[]>([]);

  const [selectedDate, setSelectedDate] = useState(
    getIndiaToday()
  );

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(
    null
  );

  // ------------------------------------------------
  // RESTORE CLOUD TASKS + LOAD SQLITE
  // ------------------------------------------------

  const loadTasks = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) {
        setLoading(true);
      }

      setError(null);

      const userId = await getUserId();

      try {
        const restoreResult = await restoreTasksFromServer(userId);

        console.log(
          "TASK RESTORATION RESULT:",
          restoreResult
        );

      } catch (syncError) {
        console.log(
          "CLOUD RESTORATION UNAVAILABLE:",
          syncError
        );
      }

      const localTasks = await getLocalTasks(userId);

      setTasks(localTasks);

      console.log(
        "TASKS LOADED FROM SQLITE:",
        localTasks.length
      );

    } catch (err: any) {
      console.log("TASK RESTORE / LOAD ERROR:", err);

      setError(
        err?.message || "Unable to load your tasks."
      );

    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // ------------------------------------------------
  // REFRESH WHEN SCREEN OPENS
  // ------------------------------------------------

  useFocusEffect(
    useCallback(() => {
      loadTasks(true);
    }, [loadTasks])
  );

  // ------------------------------------------------
  // AVAILABLE DATES
  // 3 PAST DAYS + TODAY + FUTURE TASK DATES
  // ------------------------------------------------

  const availableDates = useMemo(() => {

    const today = getIndiaToday();

    const dates: string[] = [];

    // Generate previous 3 dates.
    for (let i = 3; i >= 1; i--) {

      const date = parseDate(today);

      date.setDate(date.getDate() - i);

      const formattedDate = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");

      dates.push(formattedDate);
    }

    // Always include today.
    dates.push(today);

    // Include all future dates having tasks.
    const futureDates = Array.from(
      new Set(
        tasks.map((task) => task.task_date)
      )
    )
      .filter((date) => date > today)
      .sort((a, b) => a.localeCompare(b));

    return [
      ...dates,
      ...futureDates,
    ];

  }, [tasks]);

  // ------------------------------------------------
  // ACTIVE DATE
  // ------------------------------------------------

  const activeDate = availableDates.includes(selectedDate)
    ? selectedDate
    : getIndiaToday();

  // ------------------------------------------------
  // TASKS FOR SELECTED DATE
  // ------------------------------------------------

  const dailyTasks = useMemo(() => {

    return tasks
      .filter((task) => task.task_date === activeDate)
      .sort(
        (a, b) =>
          getTimeValue(a.start_time) -
          getTimeValue(b.start_time)
      );

  }, [tasks, activeDate]);

  // ------------------------------------------------
  // ADD TASK
  // ------------------------------------------------

  const handleAddTask = () => {
    router.push({
      pathname: "/add-task",
      params: {
        date: activeDate,
      },
    });
  };

  // ------------------------------------------------
  // TODAY'S TASKS NAVIGATION
  // ------------------------------------------------

  const handleTodayTasks = () => {
    router.push("/today-tasks" as any);
  };

  // ------------------------------------------------
  // REFRESH
  // ------------------------------------------------

  const handleRefresh = () => {
    setRefreshing(true);
    loadTasks(false);
  };

  // ------------------------------------------------
  // TOGGLE TASK COMPLETION
  // ------------------------------------------------

  const toggleTask = async (task: Task) => {

    if (updatingTaskId) return;

    const previousStatus = task.status;

    const newStatus: TaskStatus =
      previousStatus === "completed"
        ? "pending"
        : "completed";

    setUpdatingTaskId(task.id);

    setTasks((previous) =>
      previous.map((item) =>
        item.id === task.id
          ? { ...item, status: newStatus }
          : item
      )
    );

    try {

      const userId = await getUserId();

      await updateLocalTaskStatus(
        userId,
        task.id,
        newStatus
      );

    } catch (err: any) {

      setTasks((previous) =>
        previous.map((item) =>
          item.id === task.id
            ? { ...item, status: previousStatus }
            : item
        )
      );

      Alert.alert(
        "Update Failed",
        err?.message || "Unable to update this task."
      );

    } finally {
      setUpdatingTaskId(null);
    }
  };

  // ------------------------------------------------
  // DATE SELECTOR
  // ------------------------------------------------

  const renderDateSelector = () => {

    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dateList}
      >

        {availableDates.map((date) => {

          const active = date === activeDate;

          const isToday = date === getIndiaToday();

          const isPast = date < getIndiaToday();

          const dateInfo = formatShortDate(date);

          const count = tasks.filter(
            (task) => task.task_date === date
          ).length;

          return (
            <Pressable
              key={date}
              onPress={() => setSelectedDate(date)}
              style={[
                styles.dateItem,
                active && styles.activeDateItem,
              ]}
            >

              <Text
                style={[
                  styles.dateWeekday,
                  active && styles.activeDateText,
                ]}
              >
                {isToday
                  ? "TODAY"
                  : isPast
                    ? dateInfo.weekday
                    : dateInfo.weekday}
              </Text>

              <Text
                style={[
                  styles.dateDay,
                  active && styles.activeDateDay,
                ]}
              >
                {dateInfo.day}
              </Text>

              <Text
                style={[
                  styles.dateMonth,
                  active && styles.activeDateText,
                ]}
              >
                {dateInfo.month}
              </Text>

              <Text
                style={[
                  styles.dateTaskCount,
                  active && styles.activeDateCountText,
                ]}
              >
                {count} Tasks
              </Text>

            </Pressable>
          );
        })}

      </ScrollView>
    );
  };

  // ------------------------------------------------
  // TASK TIMELINE ITEM
  // ------------------------------------------------

  const renderTask = (task: Task, index: number) => {

    const isLast = index === dailyTasks.length - 1;

    const completed = task.status === "completed";

    const priority = task.priority || "low";

    const priorityColor = getPriorityColor(priority);

    return (
      <View key={task.id} style={styles.timelineRow}>

        <View style={styles.timeColumn}>

          <Text style={styles.startTime}>
            {formatTime(task.start_time)}
          </Text>

          <Text style={styles.endTime}>
            {formatTime(task.end_time)}
          </Text>

        </View>

        <View style={styles.timelineTrack}>

          <View
            style={[
              styles.timelineDot,
              completed && styles.completedDot,
            ]}
          >
            {completed && (
              <Check size={9} color="#FFFFFF" />
            )}
          </View>

          {!isLast && (
            <View style={styles.timelineLine} />
          )}

        </View>

        <View style={styles.taskContent}>

          <View style={styles.taskTopRow}>

            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>
                {(task.category || "GENERAL").toUpperCase()}
              </Text>
            </View>

            <Pressable
              onPress={() => toggleTask(task)}
              disabled={updatingTaskId !== null}
              hitSlop={10}
              style={styles.completionButton}
            >

              {updatingTaskId === task.id ? (

                <ActivityIndicator
                  size="small"
                  color={COLORS.red}
                />

              ) : completed ? (

                <CheckCircle2
                  size={19}
                  color={COLORS.red}
                />

              ) : (

                <Circle
                  size={19}
                  color={COLORS.subtle}
                />

              )}

            </Pressable>

          </View>

          <Text
            style={[
              styles.taskTitle,
              completed && styles.completedTitle,
            ]}
          >
            {task.title}
          </Text>

          {task.description ? (
            <Text style={styles.description}>
              {task.description}
            </Text>
          ) : null}

          <View style={styles.taskBottomRow}>

            <View style={styles.priorityRow}>

              <Flag
                size={12}
                color={priorityColor}
              />

              <Text
                style={[
                  styles.priorityText,
                  { color: priorityColor },
                ]}
              >
                {priority.charAt(0).toUpperCase() +
                  priority.slice(1)} Priority
              </Text>

            </View>

            <View style={styles.durationRow}>

              <Clock3
                size={11}
                color={COLORS.subtle}
              />

              <Text style={styles.durationText}>
                {formatTime(task.start_time)} - {formatTime(task.end_time)}
              </Text>

            </View>

          </View>

          {!isLast && (
            <View style={styles.taskSeparator} />
          )}

        </View>

      </View>
    );
  };

  // ------------------------------------------------
  // LOADING
  // ------------------------------------------------

  const renderLoading = () => (

    <View style={styles.centerState}>

      <ActivityIndicator
        size="large"
        color={COLORS.red}
      />

      <Text style={styles.stateTitle}>
        Restoring Your Tasks...
      </Text>

      <Text style={styles.stateDescription}>
        Fetching your saved tasks and updating your local database.
      </Text>

    </View>
  );

  // ------------------------------------------------
  // ERROR
  // ------------------------------------------------

  const renderError = () => (

    <View style={styles.emptyCard}>

      <ListTodo
        size={28}
        color={COLORS.red}
      />

      <Text style={styles.emptyTitle}>
        Unable to Restore Tasks
      </Text>

      <Text style={styles.emptyDescription}>
        {error}
      </Text>

      <Pressable
        style={styles.emptyButton}
        onPress={() => loadTasks(true)}
      >
        <Text style={styles.emptyButtonText}>
          Try Again
        </Text>
      </Pressable>

    </View>
  );

  // ------------------------------------------------
  // EMPTY STATE
  // ------------------------------------------------

  const renderEmptyState = () => (

    <View style={styles.emptyCard}>

      <ListTodo
        size={28}
        color={COLORS.red}
      />

      <Text style={styles.emptyTitle}>
        No Tasks Scheduled
      </Text>

      <Text style={styles.emptyDescription}>
        {activeDate === getIndiaToday()
          ? "You don't have any tasks scheduled for today."
          : activeDate < getIndiaToday()
            ? "There are no tasks saved for this previous date."
            : "There are no tasks scheduled for this date."}
      </Text>

      <Pressable
        style={styles.emptyButton}
        onPress={handleAddTask}
      >

        <Plus
          size={15}
          color="#FFFFFF"
        />

        <Text style={styles.emptyButtonText}>
          Create Task
        </Text>

      </Pressable>

    </View>
  );

  // ------------------------------------------------
  // SCREEN UI
  // ------------------------------------------------

  return (

    <View style={styles.container}>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.red}
            colors={[COLORS.red]}
          />
        }
      >

        {/* HEADER */}

        <View style={styles.header}>

          <View>

            <Text style={styles.eyebrow}>
              YOUR PRODUCTIVITY
            </Text>

            <Text style={styles.heading}>
              My Tasks
            </Text>

            <Text style={styles.headerSubtitle}>
              Manage and organize your daily activities.
            </Text>

          </View>

          <Pressable
            style={styles.addButton}
            onPress={handleAddTask}
          >
            <Plus
              size={20}
              color="#FFFFFF"
            />
          </Pressable>

        </View>

        {/* TODAY'S TASKS */}

        <Pressable
          style={styles.todayTasksNavigation}
          onPress={handleTodayTasks}
        >

          <View style={styles.todayTasksIcon}>
            <CalendarDays
              size={19}
              color={COLORS.red}
            />
          </View>

          <View style={styles.todayTasksTextContainer}>

            <Text style={styles.todayTasksTitle}>
              Today's Tasks
            </Text>

            <Text style={styles.todayTasksSubtitle}>
              View and manage your daily task schedule
            </Text>

          </View>

          <ChevronRight
            size={20}
            color="#737373"
          />

        </Pressable>

        {/* SCHEDULED DATES */}

        <View style={styles.datesSection}>

          <View style={styles.sectionHeading}>

            <View style={styles.sectionTitleRow}>

              <CalendarDays
                size={15}
                color={COLORS.red}
              />

              <Text style={styles.sectionTitle}>
                Scheduled Dates
              </Text>

            </View>

            <Text style={styles.sectionCount}>
              {availableDates.length} Dates
            </Text>

          </View>

          {loading && tasks.length === 0 ? (

            <View style={styles.smallLoading}>

              <ActivityIndicator
                size="small"
                color={COLORS.red}
              />

            </View>

          ) : (

            renderDateSelector()

          )}

        </View>

        {/* TASK TIMELINE */}

        <View style={styles.timelineSection}>

          <View style={styles.timelineHeading}>

            <View>

              <Text style={styles.timelineTitle}>
                Task Timeline
              </Text>

              <Text style={styles.timelineSubtitle}>
                {formatDate(activeDate)}
              </Text>

            </View>

            <View style={styles.timelineIcon}>

              <Clock3
                size={17}
                color={COLORS.red}
              />

            </View>

          </View>

          {loading && tasks.length === 0 ? (

            renderLoading()

          ) : error && tasks.length === 0 ? (

            renderError()

          ) : dailyTasks.length > 0 ? (

            <View style={styles.timelineContainer}>

              {dailyTasks.map(renderTask)}

            </View>

          ) : (

            renderEmptyState()

          )}

        </View>

        <View style={{ height: 35 }} />

      </ScrollView>

    </View>

  );
}

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 30,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 19,
  },

  eyebrow: {
    color: COLORS.red,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.6,
    marginBottom: 5,
  },

  heading: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: "900",
  },

  headerSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },

  addButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.red,
    justifyContent: "center",
    alignItems: "center",
  },

  todayTasksNavigation: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 13,
    padding: 13,
    marginBottom: 22,
  },

  todayTasksIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#FCE8EA",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 11,
  },

  todayTasksTextContainer: {
    flex: 1,
  },

  todayTasksTitle: {
    color: "#171717",
    fontSize: 12,
    fontWeight: "800",
  },

  todayTasksSubtitle: {
    color: "#737373",
    fontSize: 9,
    marginTop: 4,
  },

  datesSection: {
    marginBottom: 25,
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 11,
  },

  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  sectionTitle: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },

  sectionCount: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "700",
  },

  dateList: {
    gap: 7,
    paddingRight: 3,
  },

  dateItem: {
    width: 57,
    height: 70,
    borderRadius: 9,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  activeDateItem: {
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.red,
    borderWidth: 1.5,
  },

  dateWeekday: {
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: "700",
  },

  dateDay: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "900",
    marginVertical: 1,
  },

  activeDateDay: {
    color: COLORS.red,
  },

  dateMonth: {
    color: COLORS.muted,
    fontSize: 8,
  },

  activeDateText: {
    color: COLORS.white,
  },

  dateTaskCount: {
    color: COLORS.subtle,
    fontSize: 7,
    marginTop: 3,
  },

  activeDateCountText: {
    color: COLORS.red,
    fontWeight: "800",
  },

  smallLoading: {
    height: 70,
    justifyContent: "center",
    alignItems: "center",
  },

  timelineSection: {
    marginTop: 1,
  },

  timelineHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 23,
  },

  timelineTitle: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "900",
  },

  timelineSubtitle: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 5,
  },

  timelineIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.redSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  timelineContainer: {
    paddingTop: 2,
  },

  timelineRow: {
    flexDirection: "row",
    minHeight: 125,
  },

  timeColumn: {
    width: 69,
    paddingTop: 2,
  },

  startTime: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "800",
  },

  endTime: {
    color: COLORS.subtle,
    fontSize: 9,
    marginTop: 5,
  },

  timelineTrack: {
    width: 23,
    alignItems: "center",
  },

  timelineDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: COLORS.red,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2,
  },

  completedDot: {
    backgroundColor: COLORS.red,
    borderColor: COLORS.red,
  },

  timelineLine: {
    position: "absolute",
    top: 13,
    bottom: 0,
    width: 1.5,
    backgroundColor: "#493030",
  },

  taskContent: {
    flex: 1,
    marginLeft: 9,
    paddingBottom: 18,
  },

  taskTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 9,
  },

  categoryBadge: {
    backgroundColor: COLORS.redSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 5,
  },

  categoryText: {
    color: "#FF8991",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.8,
  },

  completionButton: {
    padding: 3,
  },

  taskTitle: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 6,
  },

  completedTitle: {
    color: "#6eca18",
  },

  description: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 16,
    marginBottom: 11,
  },

  taskBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },

  priorityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  priorityText: {
    fontSize: 9,
    fontWeight: "800",
  },

  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  durationText: {
    color: COLORS.subtle,
    fontSize: 8,
  },

  taskSeparator: {
    height: 1,
    backgroundColor: COLORS.border,
    marginTop: 18,
  },

  centerState: {
    backgroundColor: COLORS.surface,
    borderRadius: 13,
    padding: 25,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  stateTitle: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 12,
  },

  stateDescription: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 5,
    textAlign: "center",
  },

  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    alignItems: "center",
  },

  emptyTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 12,
  },

  emptyDescription: {
    color: COLORS.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 7,
    marginBottom: 16,
  },

  emptyButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: COLORS.red,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 9,
  },

  emptyButtonText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "800",
  },

});
