
import React, {
  useCallback,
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

import { SafeAreaView } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import { jwtDecode } from "jwt-decode";

import {
  ArrowLeft,
  Clock3,
  Circle,
  CheckCircle2,
  Check,
  Sparkles,
  CalendarDays,
  Flag,
  RefreshCw,
  Plus,
} from "lucide-react-native";

import Svg, {
  Circle as SvgCircle,
} from "react-native-svg";

import {
  getTasksByDate,
  updateLocalTaskStatus,
  LocalTask,
} from "@/services/localTaskService";

// ============================================
// COLORS
// ============================================

const COLORS = {
  background: "#101010",
  surface: "#191919",
  surfaceLight: "#222222",
  border: "#303030",
  red: "#F04452",
  redSoft: "#351C20",
  white: "#FFFFFF",
  muted: "#A1A1AA",
  subtle: "#737373",
  green: "#4ADE80",
};

// ============================================
// TYPES
// ============================================

type SupabaseJwt = {
  sub?: string;
};

type Priority =
  | "low"
  | "medium"
  | "high"
  | "urgent";

// ============================================
// DATE
// ============================================

const getLocalDate = (): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find(p => p.type === "year")?.value;
  const month = parts.find(p => p.type === "month")?.value;
  const day = parts.find(p => p.type === "day")?.value;

  return `${year}-${month}-${day}`;
};

// ============================================
// AUTHENTICATED USER
// ============================================

const getAuthenticatedUserId = async (): Promise<string> => {
  const token = await SecureStore.getItemAsync("access_token");

  if (!token) {
    throw new Error("Session expired. Please log in again.");
  }

  let decoded: SupabaseJwt;

  try {
    decoded = jwtDecode<SupabaseJwt>(token);
  } catch {
    throw new Error("Unable to identify your account.");
  }

  if (!decoded.sub) {
    throw new Error("User ID not found in authentication token.");
  }

  return decoded.sub;
};

// ============================================
// TIME HELPERS
// ============================================

const formatTime = (time: string | null): string => {
  if (!time) return "Not scheduled";

  const parts = time.split(":");

  if (parts.length < 2) return time;

  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);

  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return time;
  }

  const period = hours >= 12 ? "PM" : "AM";
  const formattedHours = hours % 12 || 12;

  return `${formattedHours}:${String(minutes).padStart(2, "0")} ${period}`;
};

const formatTaskTime = (task: LocalTask): string => {
  const start = task.start_time;
  const end = task.end_time;

  if (!start && !end) return "Time not specified";

  if (!start) return formatTime(end);
  if (!end) return formatTime(start);

  return `${formatTime(start)} – ${formatTime(end)}`;
};

const getStartTime = (task: LocalTask): string => {
  return task.start_time
    ? formatTime(task.start_time)
    : "Anytime";
};

// ============================================
// PRIORITY HELPERS
// ============================================

const formatPriority = (
  priority: Priority
): string => {
  switch (priority) {
    case "urgent":
      return "Urgent";
    case "high":
      return "High";
    case "medium":
      return "Medium";
    default:
      return "Low";
  }
};

const getPriorityColor = (priority: Priority) => {
  switch (priority) {
    case "urgent":
      return "#FF5964";
    case "high":
      return "#F04452";
    case "medium":
      return "#E5A0A5";
    default:
      return "#A1A1AA";
  }
};

// ============================================
// COMPLETION CIRCLE
// ============================================

function CompletionCircle({
  completed,
  total,
  color,
}: {
  completed: number;
  total: number;
  color: string;
}) {
  const size = 48;
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const percentage =
    total > 0
      ? Math.round((completed / total) * 100)
      : 0;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <SvgCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={COLORS.border}
          strokeWidth={strokeWidth}
          fill="none"
        />

        <SvgCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={
            circumference -
            (percentage / 100) * circumference
          }
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>

      <View style={styles.circleCenter}>
        <Text style={[styles.circlePercentage, { color }]}>
          {percentage}%
        </Text>
      </View>
    </View>
  );
}

// ============================================
// MAIN SCREEN
// ============================================

export default function TodayTasksScreen() {
  const router = useRouter();

  const today = getLocalDate();

  const [tasks, setTasks] = useState<LocalTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");

  // ==========================================
  // LOAD TASKS FROM SQLITE
  // ==========================================

  const loadTasks = useCallback(async (refresh = false) => {
    try {
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      setLoadError("");

      const userId = await getAuthenticatedUserId();

      const localTasks = await getTasksByDate(
        userId,
        today
      );

      // Sort by start time.
      const sortedTasks = [...localTasks].sort((a, b) => {
        return (a.start_time || "99:99").localeCompare(
          b.start_time || "99:99"
        );
      });

      setTasks(sortedTasks);

      console.log(
        "TODAY TASKS LOADED FROM SQLITE:",
        sortedTasks
      );
    } catch (error: any) {
      console.log("TODAY TASK LOAD ERROR:", error);

      setLoadError(
        error?.message || "Unable to load local tasks."
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [today]);

  // Reload every time this screen becomes active.
  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [loadTasks])
  );

  // ==========================================
  // REFRESH
  // ==========================================

  const onRefresh = () => {
    loadTasks(true);
  };

  // ==========================================
  // UPDATE TASK STATUS
  // ==========================================

  const toggleTask = async (task: LocalTask) => {
    if (updatingId) return;

    const newStatus =
      task.status === "completed"
        ? "pending"
        : "completed";

    try {
      setUpdatingId(task.id);

      const userId = await getAuthenticatedUserId();

      // Update SQLite and add operation to sync queue.
      const updatedTask = await updateLocalTaskStatus(
        userId,
        task.id,
        newStatus
      );

      setTasks(previous =>
        previous.map(item =>
          item.id === task.id
            ? updatedTask
            : item
        )
      );

      console.log(
        "LOCAL TASK STATUS UPDATED:",
        updatedTask
      );
    } catch (error: any) {
      Alert.alert(
        "Update failed",
        error?.message || "Unable to update task."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // ==========================================
  // STATISTICS
  // ==========================================

  const completedCount = tasks.filter(
    task => task.status === "completed"
  ).length;

  const priorityTasks = tasks.filter(
    task =>
      task.priority === "high" ||
      task.priority === "urgent"
  );

  const completedPriorityCount = priorityTasks.filter(
    task => task.status === "completed"
  ).length;

  const pendingCount = tasks.filter(
    task => task.status === "pending"
  ).length;

  // ==========================================
  // UI
  // ==========================================

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.red}
              colors={[COLORS.red]}
            />
          }
        >

          {/* HEADER */}

          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <ArrowLeft size={20} color={COLORS.white} />
            </Pressable>

            <View style={styles.headerTextContainer}>
              <Text style={styles.headerTitle}>
                Today's Schedule
              </Text>

              <Text style={styles.headerSubtitle}>
                Your complete daily timeline
              </Text>
            </View>

            <View style={styles.headerAccent}>
              <CalendarDays size={19} color={COLORS.red} />
            </View>
          </View>

          {/* DATE CARD */}

          <View style={styles.dateCard}>
            <View style={styles.dateIcon}>
              <CalendarDays size={21} color={COLORS.red} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.dateTitle}>
                {new Date().toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  timeZone: "Asia/Kolkata",
                })}
              </Text>

              <Text style={styles.dateSubtitle}>
                Stay focused and make today productive.
              </Text>
            </View>

            <View style={styles.dateAccent} />
          </View>

          {/* LOADING */}

          {isLoading ? (
            <View style={styles.stateContainer}>
              <ActivityIndicator
                size="large"
                color={COLORS.red}
              />

              <Text style={styles.stateText}>
                Loading today's tasks from SQLite...
              </Text>
            </View>
          ) : loadError ? (
            <View style={styles.stateContainer}>
              <RefreshCw size={28} color={COLORS.red} />

              <Text style={styles.emptyTitle}>
                Unable to load tasks
              </Text>

              <Text style={styles.stateText}>
                {loadError}
              </Text>

              <Pressable
                style={styles.retryButton}
                onPress={() => loadTasks()}
              >
                <Text style={styles.retryButtonText}>
                  Try Again
                </Text>
              </Pressable>
            </View>
          ) : (
            <>

              {/* DAILY PROGRESS */}

              <View style={styles.sectionHeading}>
                <Text style={styles.sectionTitle}>
                  Daily Progress
                </Text>

                <Text style={styles.sectionCaption}>
                  YOUR OVERVIEW
                </Text>
              </View>

              <View style={styles.miniStatsContainer}>
                <View style={styles.miniStatCard}>
                  <View style={styles.miniStatInfo}>
                    <Text style={styles.miniStatLabel}>
                      TOTAL TASKS
                    </Text>

                    <Text style={styles.miniStatNumber}>
                      {tasks.length}
                    </Text>

                    <Text style={styles.miniStatSubtext}>
                      {completedCount} completed
                    </Text>
                  </View>

                  <CompletionCircle
                    completed={completedCount}
                    total={tasks.length}
                    color={COLORS.red}
                  />
                </View>

                <View style={styles.miniStatCard}>
                  <View style={styles.miniStatInfo}>
                    <Text style={styles.miniStatLabel}>
                      PRIORITY TASKS
                    </Text>

                    <Text style={styles.miniStatNumber}>
                      {priorityTasks.length}
                    </Text>

                    <Text style={styles.miniStatSubtext}>
                      {completedPriorityCount} completed
                    </Text>
                  </View>

                  <CompletionCircle
                    completed={completedPriorityCount}
                    total={priorityTasks.length}
                    color={COLORS.white}
                  />
                </View>
              </View>

              {/* TIMELINE HEADING */}

              <View style={styles.timelineHeading}>
                <View>
                  <Text style={styles.sectionTitle}>
                    Task Timeline
                  </Text>

                  <Text style={styles.timelineSubtitle}>
                    Your activities arranged by start time
                  </Text>
                </View>

                <View style={styles.timelineIcon}>
                  <Clock3 size={17} color={COLORS.red} />
                </View>
              </View>

              {/* EMPTY STATE */}

              {tasks.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <View style={styles.emptyIcon}>
                    <CalendarDays
                      size={27}
                      color={COLORS.red}
                    />
                  </View>

                  <Text style={styles.emptyTitle}>
                    No tasks for today
                  </Text>

                  <Text style={styles.emptyDescription}>
                    You haven't added any tasks for today.
                    Create a new task to get started.
                  </Text>

                  <Pressable
                    style={styles.addTaskButton}
                    onPress={() => router.push("/add-task")}
                  >
                    <Plus size={15} color={COLORS.white} />

                    <Text style={styles.addTaskButtonText}>
                      Add Task
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.timelineContainer}>
                  {tasks.map((task, index) => {
                    const isLast = index === tasks.length - 1;

                    const priorityColor = getPriorityColor(
                      task.priority
                    );

                    const completed =
                      task.status === "completed";

                    const isUpdating =
                      updatingId === task.id;

                    return (
                      <View
                        key={task.id}
                        style={styles.timelineRow}
                      >
                        {/* TIME */}

                        <View style={styles.timeColumn}>
                          <Text style={styles.startTime}>
                            {getStartTime(task)}
                          </Text>
                        </View>

                        {/* TIMELINE TRACK */}

                        <View style={styles.timelineTrack}>
                          <View
                            style={[
                              styles.timelineDot,
                              completed && styles.completedDot,
                            ]}
                          >
                            {completed && (
                              <Check
                                size={9}
                                color={COLORS.white}
                              />
                            )}
                          </View>

                          {!isLast && (
                            <View style={styles.timelineLine} />
                          )}
                        </View>

                        {/* TASK DETAILS */}

                        <View style={styles.taskContent}>
                          <View style={styles.taskTopRow}>
                            <View style={styles.categoryBadge}>
                              <Text style={styles.categoryText}>
                                {(task.category || "Other").toUpperCase()}
                              </Text>
                            </View>

                            <Pressable
                              onPress={() => toggleTask(task)}
                              disabled={!!updatingId}
                              hitSlop={10}
                              style={styles.completionButton}
                            >
                              {isUpdating ? (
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
                            <Text style={styles.taskDescription}>
                              {task.description}
                            </Text>
                          ) : null}

                          <View style={styles.taskDetails}>
                            <Clock3
                              size={12}
                              color={COLORS.subtle}
                            />

                            <Text style={styles.taskDetailText}>
                              {formatTaskTime(task)}
                            </Text>
                          </View>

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
                                {formatPriority(task.priority)} Priority
                              </Text>
                            </View>

                            {completed && (
                              <Text style={styles.completedLabel}>
                                COMPLETED
                              </Text>
                            )}

                            {task.status === "failed" && (
                              <Text style={styles.failedLabel}>
                                FAILED
                              </Text>
                            )}
                          </View>

                          {/* LOCAL SYNC STATUS */}

                          <View style={styles.syncRow}>
                            <View
                              style={[
                                styles.syncDot,
                                task.sync_status === "synced"
                                  ? styles.syncedDot
                                  : styles.pendingDot,
                              ]}
                            />

                            <Text style={styles.syncText}>
                              {task.sync_status === "synced"
                                ? "Synced"
                                : "Saved locally · Waiting to sync"}
                            </Text>
                          </View>

                          {!isLast && (
                            <View style={styles.taskSeparator} />
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* SUGGESTIONS */}

              <View style={styles.suggestionsHeading}>
                <View>
                  <Text style={styles.sectionTitle}>
                    Suggestions for You
                  </Text>

                  <Text style={styles.timelineSubtitle}>
                    A little guidance for a productive day
                  </Text>
                </View>

                <View style={styles.timelineIcon}>
                  <Sparkles size={17} color={COLORS.red} />
                </View>
              </View>

              {priorityTasks.length > 0 && (
                <View style={styles.suggestionCard}>
                  <View style={styles.suggestionIcon}>
                    <Flag size={19} color={COLORS.red} />
                  </View>

                  <View style={styles.suggestionContent}>
                    <Text style={styles.suggestionTitle}>
                      Focus on priority tasks
                    </Text>

                    <Text style={styles.suggestionDescription}>
                      You have {priorityTasks.length} high or urgent
                      priority task(s). Consider completing them first.
                    </Text>
                  </View>
                </View>
              )}

              {completedCount === tasks.length &&
                tasks.length > 0 && (
                  <View style={styles.suggestionCard}>
                    <View style={styles.suggestionIcon}>
                      <CheckCircle2
                        size={19}
                        color={COLORS.green}
                      />
                    </View>

                    <View style={styles.suggestionContent}>
                      <Text style={styles.suggestionTitle}>
                        Excellent work!
                      </Text>

                      <Text style={styles.suggestionDescription}>
                        You have completed all your tasks for today.
                        Keep up the great work.
                      </Text>
                    </View>
                  </View>
                )}

              {pendingCount > 0 && (
                <View style={styles.suggestionCard}>
                  <View style={styles.suggestionIcon}>
                    <Sparkles
                      size={19}
                      color={COLORS.red}
                    />
                  </View>

                  <View style={styles.suggestionContent}>
                    <Text style={styles.suggestionTitle}>
                      Keep making progress
                    </Text>

                    <Text style={styles.suggestionDescription}>
                      {pendingCount} task(s) remain incomplete.
                      Take them one at a time.
                    </Text>
                  </View>
                </View>
              )}
            </>
          )}

          <View style={{ height: 25 }} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  content: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 35,
  },

  // HEADER

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 13,
  },

  headerTextContainer: {
    flex: 1,
  },

  headerTitle: {
    color: COLORS.white,
    fontSize: 21,
    fontWeight: "800",
  },

  headerSubtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
  },

  headerAccent: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.redSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  // DATE

  dateCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    marginBottom: 25,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },

  dateIcon: {
    width: 45,
    height: 45,
    borderRadius: 13,
    backgroundColor: COLORS.redSoft,
    justifyContent: "center",
    alignItems: "center",
  },

  dateTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },

  dateSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },

  dateAccent: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    width: 3,
    backgroundColor: COLORS.red,
  },

  // SECTION

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 13,
  },

  sectionTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "800",
  },

  sectionCaption: {
    color: COLORS.red,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1,
  },

  // STATS

  miniStatsContainer: {
    flexDirection: "row",
    gap: 11,
    marginBottom: 30,
  },

  miniStatCard: {
    flex: 1,
    minHeight: 100,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    paddingHorizontal: 12,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  miniStatInfo: {
    flex: 1,
  },

  miniStatLabel: {
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.6,
  },

  miniStatNumber: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: "900",
    marginTop: 5,
  },

  miniStatSubtext: {
    color: COLORS.subtle,
    fontSize: 9,
    marginTop: 3,
  },

  circleCenter: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },

  circlePercentage: {
    fontSize: 9,
    fontWeight: "900",
  },

  // TIMELINE

  timelineHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
  },

  timelineSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
    lineHeight: 15,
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
    marginBottom: 28,
  },

  timelineRow: {
    flexDirection: "row",
    minHeight: 120,
  },

  timeColumn: {
    width: 69,
    paddingTop: 2,
  },

  startTime: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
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
    backgroundColor: "#393030",
  },

  // TASK CONTENT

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
    fontWeight: "700",
    marginBottom: 9,
  },

  completedTitle: {
    color: "#929292",
    textDecorationLine: "line-through",
  },

  taskDescription: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 16,
    marginBottom: 9,
  },

  taskDetails: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },

  taskDetailText: {
    color: COLORS.muted,
    fontSize: 9,
  },

  taskBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  priorityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  priorityText: {
    fontSize: 9,
    fontWeight: "700",
  },

  completedLabel: {
    color: COLORS.green,
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 0.7,
  },

  failedLabel: {
    color: COLORS.red,
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 0.7,
  },

  taskSeparator: {
    height: 1,
    backgroundColor: COLORS.border,
    marginTop: 17,
  },

  // SYNC STATUS

  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 9,
  },

  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  syncedDot: {
    backgroundColor: COLORS.green,
  },

  pendingDot: {
    backgroundColor: "#E5A0A5",
  },

  syncText: {
    color: COLORS.subtle,
    fontSize: 8,
  },

  // LOADING

  stateContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 55,
    paddingHorizontal: 20,
  },

  stateText: {
    color: COLORS.muted,
    fontSize: 11,
    textAlign: "center",
    marginTop: 12,
    lineHeight: 18,
  },

  // EMPTY STATE

  emptyContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    padding: 25,
    marginBottom: 28,
  },

  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: COLORS.redSoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },

  emptyTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
    marginTop: 13,
  },

  emptyDescription: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 8,
  },

  retryButton: {
    backgroundColor: COLORS.red,
    borderRadius: 9,
    paddingHorizontal: 23,
    paddingVertical: 11,
    marginTop: 18,
  },

  retryButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "800",
  },

  addTaskButton: {
    backgroundColor: COLORS.red,
    borderRadius: 9,
    paddingHorizontal: 23,
    paddingVertical: 11,
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  addTaskButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "800",
  },

  // SUGGESTIONS

  suggestionsHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    marginTop: 2,
  },

  suggestionCard: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 14,
    marginBottom: 11,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  suggestionIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: COLORS.redSoft,
    justifyContent: "center",
    alignItems: "center",
  },

  suggestionContent: {
    flex: 1,
  },

  suggestionTitle: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },

  suggestionDescription: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 6,
  },
});
