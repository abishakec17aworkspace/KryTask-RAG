
import React, {
  useCallback,
  useState,
  useMemo,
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
  Trash2,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  Lightbulb,
} from "lucide-react-native";

import Svg, {
  Circle as SvgCircle,
} from "react-native-svg";

import {
  getTasksByDate,
  updateLocalTaskStatus,
  deleteLocalTask,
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

const formatPriority = (priority: Priority): string => {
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
      return "#D89A9F";
    default:
      return "#929292";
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
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");

  // Daily Progress dropdown only
  const [showDailyProgress, setShowDailyProgress] = useState(false);

  // ==========================================
  // LOAD TASKS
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

      const sortedTasks = [...localTasks].sort((a, b) => {
        return (a.start_time || "99:99").localeCompare(
          b.start_time || "99:99"
        );
      });

      setTasks(sortedTasks);

      console.log("TODAY TASKS LOADED:", sortedTasks);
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
    if (updatingId || deletingId) return;

    const newStatus =
      task.status === "completed"
        ? "pending"
        : "completed";

    try {
      setUpdatingId(task.id);

      const userId = await getAuthenticatedUserId();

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

      console.log("TASK STATUS UPDATED:", updatedTask);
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
  // DELETE TASK
  // ==========================================

  const confirmDeleteTask = async (task: LocalTask) => {
    if (updatingId || deletingId) return;

    try {
      setDeletingId(task.id);

      const userId = await getAuthenticatedUserId();

      await deleteLocalTask(userId, task.id);

      setTasks(previous =>
        previous.filter(item => item.id !== task.id)
      );

      console.log("TASK DELETED:", task.id);
    } catch (error: any) {
      Alert.alert(
        "Delete failed",
        error?.message || "Unable to delete task."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const askDeleteTask = (task: LocalTask) => {
    Alert.alert(
      "Delete task?",
      `Are you sure you want to delete "${task.title}"?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void confirmDeleteTask(task);
          },
        },
      ]
    );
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

  const failedCount = tasks.filter(
    task => task.status === "failed"
  ).length;

  // ==========================================
  // AI SUGGESTIONS
  // ==========================================

  const aiSuggestions = useMemo(() => {
    const suggestions: {
      id: string;
      title: string;
      message: string;
      type: "priority" | "success" | "progress" | "tip";
    }[] = [];

    if (tasks.length === 0) {
      suggestions.push({
        id: "empty",
        title: "Let's plan your day!",
        message:
          "You don't have any tasks scheduled today. Add your first task and start building a productive routine.",
        type: "tip",
      });

      return suggestions;
    }

    const pendingPriorityTasks = priorityTasks.filter(
      task => task.status === "pending"
    );

    if (pendingPriorityTasks.length > 0) {
      suggestions.push({
        id: "priority",
        title: "Your priority needs attention",
        message:
          `You have ${pendingPriorityTasks.length} high or urgent task(s) waiting. Try completing your most important task first to make your day easier.`,
        type: "priority",
      });
    }

    if (completedCount > 0) {
      suggestions.push({
        id: "success",
        title: "You're making progress!",
        message:
          `You've already completed ${completedCount} task(s) today. Keep this momentum going and take your next task one step at a time.`,
        type: "success",
      });
    }

    if (pendingCount > 0) {
      suggestions.push({
        id: "progress",
        title: "A little focus goes a long way",
        message:
          `You still have ${pendingCount} pending task(s). Avoid multitasking and focus on finishing one task before moving to the next.`,
        type: "progress",
      });
    }

    if (failedCount > 0) {
      suggestions.push({
        id: "failed",
        title: "Review tasks that need attention",
        message:
          `You have ${failedCount} failed task(s). Take a moment to review them and decide whether to reschedule or retry.`,
        type: "tip",
      });
    }

    if (
      tasks.length > 0 &&
      completedCount === tasks.length
    ) {
      suggestions.unshift({
        id: "all-completed",
        title: "Excellent work! You're all done!",
        message:
          "You've completed every task scheduled for today. Take a well-deserved break and celebrate your progress!",
        type: "success",
      });
    }

    if (suggestions.length === 0) {
      suggestions.push({
        id: "steady",
        title: "Stay consistent",
        message:
          "Your tasks are on track. Keep following your schedule and maintain your focus throughout the day.",
        type: "tip",
      });
    }

    return suggestions.slice(0, 3);
  }, [
    tasks,
    priorityTasks,
    completedCount,
    pendingCount,
    failedCount,
  ]);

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
              <ArrowLeft size={19} color={COLORS.white} />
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
              <CalendarDays size={18} color={COLORS.red} />
            </View>
          </View>

          {/* DATE */}

          <View style={styles.dateCard}>
            <View style={styles.dateIcon}>
              <CalendarDays size={19} color={COLORS.red} />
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

          {/* LOADING / ERROR */}

          {isLoading ? (
            <View style={styles.stateContainer}>
              <ActivityIndicator
                size="large"
                color={COLORS.red}
              />

              <Text style={styles.stateText}>
                Loading today's tasks...
              </Text>
            </View>
          ) : loadError ? (
            <View style={styles.stateContainer}>
              <RefreshCw size={27} color={COLORS.red} />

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
              {/* DAILY PROGRESS DROPDOWN */}

              <Pressable
                style={styles.dropdownHeader}
                onPress={() =>
                  setShowDailyProgress(previous => !previous)
                }
              >
                <View style={styles.dropdownHeaderLeft}>
                  <View style={styles.dropdownIcon}>
                    <CalendarDays size={16} color={COLORS.red} />
                  </View>

                  <View>
                    <Text style={styles.sectionTitle}>
                      Daily Progress
                    </Text>

                    <Text style={styles.dropdownSubtitle}>
                      Your daily task overview
                    </Text>
                  </View>
                </View>

                <View style={styles.dropdownRight}>
                  <Text style={styles.dropdownCount}>
                    {completedCount}/{tasks.length}
                  </Text>

                  {showDailyProgress ? (
                    <ChevronUp size={18} color={COLORS.muted} />
                  ) : (
                    <ChevronDown size={18} color={COLORS.muted} />
                  )}
                </View>
              </Pressable>

              {showDailyProgress && (
                <View style={styles.dropdownContent}>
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
                </View>
              )}

              {/* AI SUGGESTIONS - AUTOMATIC MESSAGES */}

              <View style={styles.suggestionsSection}>
                <View style={styles.suggestionsHeading}>
                  <View style={styles.suggestionsHeadingLeft}>
                    <View style={styles.aiHeadingIcon}>
                      <Sparkles size={17} color={COLORS.red} />
                    </View>

                    <View>
                      <Text style={styles.sectionTitle}>
                        Suggestions for You
                      </Text>

                      <Text style={styles.suggestionsSubtitle}>
                        AI insights based on your daily tasks
                      </Text>
                    </View>
                  </View>

                  <View style={styles.aiBadge}>
                    <Sparkles size={10} color={COLORS.red} />

                    <Text style={styles.aiBadgeText}>
                      KRY AI
                    </Text>
                  </View>
                </View>

                {aiSuggestions.map((suggestion, index) => {
                  const isSuccess =
                    suggestion.type === "success";

                  const isPriority =
                    suggestion.type === "priority";

                  const Icon = isSuccess
                    ? CheckCircle2
                    : isPriority
                    ? Flag
                    : index === 0
                    ? Sparkles
                    : Lightbulb;

                  const iconColor = isSuccess
                    ? COLORS.green
                    : isPriority
                    ? COLORS.red
                    : COLORS.white;

                  return (
                    <View
                      key={suggestion.id}
                      style={styles.aiSuggestionCard}
                    >
                      <View style={styles.aiSuggestionTop}>
                        <View
                          style={[
                            styles.suggestionIcon,
                            isSuccess && styles.successSuggestionIcon,
                          ]}
                        >
                          <Icon
                            size={17}
                            color={iconColor}
                          />
                        </View>

                        <View style={styles.suggestionContent}>
                          <View style={styles.aiMessageLabelRow}>
                            <Text style={styles.suggestionTitle}>
                              {suggestion.title}
                            </Text>

                            <Text style={styles.aiMessageLabel}>
                              {isSuccess
                                ? "POSITIVE"
                                : isPriority
                                ? "PRIORITY"
                                : "AI TIP"}
                            </Text>
                          </View>

                          <Text style={styles.suggestionDescription}>
                            {suggestion.message}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.aiMessageFooter}>
                        <Sparkles
                          size={10}
                          color={COLORS.red}
                        />

                        <Text style={styles.aiMessageFooterText}>
                          Kry AI · Daily Insight
                        </Text>
                      </View>
                    </View>
                  );
                })}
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
                      size={25}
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

                    const isDeleting =
                      deletingId === task.id;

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

                        {/* TIMELINE */}

                        <View style={styles.timelineTrack}>
                          <View
                            style={[
                              styles.timelineDot,
                              completed && styles.completedDot,
                            ]}
                          >
                            {completed && (
                              <Check
                                size={8}
                                color={COLORS.white}
                              />
                            )}
                          </View>

                          {!isLast && (
                            <View style={styles.timelineLine} />
                          )}
                        </View>

                        {/* TASK CARD */}

                        <View
                          style={[
                            styles.taskContent,
                            completed && styles.completedTaskContent,
                          ]}
                        >
                          <View style={styles.taskTopRow}>
                            <View style={styles.categoryRow}>
                              <View
                                style={[
                                  styles.priorityIndicator,
                                  { backgroundColor: priorityColor },
                                ]}
                              />

                              <Text style={styles.categoryText}>
                                {(task.category || "Other").toUpperCase()}
                              </Text>
                            </View>

                            <View style={styles.taskActions}>
                              <Pressable
                                onPress={() => toggleTask(task)}
                                disabled={!!updatingId || !!deletingId}
                                hitSlop={8}
                                style={styles.actionButton}
                              >
                                {isUpdating ? (
                                  <ActivityIndicator
                                    size="small"
                                    color={COLORS.red}
                                  />
                                ) : completed ? (
                                  <CheckCircle2
                                    size={17}
                                    color="#269B58"
                                  />
                                ) : (
                                  <Circle
                                    size={17}
                                    color="#777777"
                                  />
                                )}
                              </Pressable>

                              <Pressable
                                onPress={() => askDeleteTask(task)}
                                disabled={!!updatingId || !!deletingId}
                                hitSlop={8}
                                style={styles.actionButton}
                              >
                                {isDeleting ? (
                                  <ActivityIndicator
                                    size="small"
                                    color={COLORS.red}
                                  />
                                ) : (
                                  <Trash2
                                    size={15}
                                    color="#777777"
                                  />
                                )}
                              </Pressable>
                            </View>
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
                            <Text
                              numberOfLines={2}
                              style={[
                                styles.taskDescription,
                                completed && styles.completedDescription,
                              ]}
                            >
                              {task.description}
                            </Text>
                          ) : null}

                          <View style={styles.taskInfoRow}>
                            <Clock3
                              size={11}
                              color="#777777"
                            />

                            <Text style={styles.taskDetailText}>
                              {formatTaskTime(task)}
                            </Text>

                            <View style={styles.infoDivider} />

                            <Flag
                              size={11}
                              color={priorityColor}
                            />

                            <Text
                              style={[
                                styles.priorityText,
                                { color: priorityColor },
                              ]}
                            >
                              {formatPriority(task.priority)}
                            </Text>
                          </View>

                          <View style={styles.taskFooter}>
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
                                  : "Waiting to sync"}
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
                        </View>
                      </View>
                    );
                  })}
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
    marginBottom: 21,
  },

  backButton: {
    width: 39,
    height: 39,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  headerTextContainer: {
    flex: 1,
  },

  headerTitle: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "800",
  },

  headerSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 4,
  },

  headerAccent: {
    width: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: COLORS.redSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  // DATE

  dateCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 13,
    padding: 12,
    marginBottom: 23,
    gap: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },

  dateIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.redSoft,
    justifyContent: "center",
    alignItems: "center",
  },

  dateTitle: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },

  dateSubtitle: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 4,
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
    marginBottom: 12,
  },

  sectionTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },

  sectionCaption: {
    color: COLORS.red,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1,
  },

  // DROPDOWN

  dropdownHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 13,
  },

  dropdownHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },

  dropdownIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.redSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  dropdownSubtitle: {
    color: COLORS.muted,
    fontSize: 8,
    marginTop: 4,
  },

  dropdownRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  dropdownCount: {
    color: COLORS.red,
    fontSize: 10,
    fontWeight: "800",
  },

  dropdownContent: {
    marginTop: -2,
    marginBottom: 12,
  },

  // STATS

  miniStatsContainer: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },

  miniStatCard: {
    flex: 1,
    minHeight: 91,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  miniStatInfo: {
    flex: 1,
  },

  miniStatLabel: {
    color: COLORS.muted,
    fontSize: 7,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  miniStatNumber: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 4,
  },

  miniStatSubtext: {
    color: COLORS.subtle,
    fontSize: 8,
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

  // AI SUGGESTIONS

  suggestionsSection: {
    marginTop: 5,
    marginBottom: 10,
  },

  suggestionsHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  suggestionsHeadingLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },

  aiHeadingIcon: {
    width: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: COLORS.redSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  suggestionsSubtitle: {
    color: COLORS.muted,
    fontSize: 8,
    marginTop: 4,
  },

  aiBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: "#57282D",
  },

  aiBadgeText: {
    color: COLORS.red,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.6,
  },

  aiSuggestionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },

  aiSuggestionTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },

  suggestionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.redSoft,
    justifyContent: "center",
    alignItems: "center",
  },

  successSuggestionIcon: {
    backgroundColor: "#183526",
  },

  suggestionContent: {
    flex: 1,
  },

  aiMessageLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
  },

  suggestionTitle: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "800",
    flex: 1,
  },

  aiMessageLabel: {
    color: COLORS.red,
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 0.6,
  },

  suggestionDescription: {
    color: COLORS.muted,
    fontSize: 9,
    lineHeight: 15,
    marginTop: 5,
  },

  aiMessageFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    marginTop: 10,
  },

  aiMessageFooterText: {
    color: COLORS.subtle,
    fontSize: 8,
    fontWeight: "600",
  },

  // TIMELINE

  timelineHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 17,
    marginTop: 9,
  },

  timelineSubtitle: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 4,
    lineHeight: 14,
  },

  timelineIcon: {
    width: 33,
    height: 33,
    borderRadius: 10,
    backgroundColor: COLORS.redSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  timelineContainer: {
    paddingTop: 2,
    marginBottom: 25,
  },

  timelineRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },

  timeColumn: {
    width: 65,
    paddingTop: 13,
  },

  startTime: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "700",
  },

  timelineTrack: {
    width: 20,
    alignItems: "center",
  },

  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.red,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2,
  },

  completedDot: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },

  timelineLine: {
    position: "absolute",
    top: 12,
    bottom: 0,
    width: 1,
    backgroundColor: "#393030",
  },

  // WHITE TASK CARDS

  taskContent: {
    flex: 1,
    marginLeft: 7,
    marginBottom: 12,
    paddingHorizontal: 11,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E5E5",
  },

  completedTaskContent: {
    backgroundColor: "#F1F1F1",
    borderColor: "#E0E0E0",
  },

  taskTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },

  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  priorityIndicator: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },

  categoryText: {
    color: "#777777",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.6,
  },

  taskActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  actionButton: {
    minWidth: 20,
    minHeight: 22,
    alignItems: "center",
    justifyContent: "center",
  },

  taskTitle: {
    color: "#171717",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 5,
  },

  completedTitle: {
    color: "#888888",
  },

  taskDescription: {
    color: "#666666",
    fontSize: 9,
    lineHeight: 14,
    marginBottom: 7,
  },

  completedDescription: {
    color: "#999999",
  },

  taskInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },

  taskDetailText: {
    color: "#666666",
    fontSize: 8,
  },

  infoDivider: {
    width: 1,
    height: 10,
    backgroundColor: "#D0D0D0",
    marginHorizontal: 3,
  },

  priorityText: {
    fontSize: 8,
    fontWeight: "700",
  },

  taskFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: "#E5E5E5",
  },

  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  syncDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },

  syncedDot: {
    backgroundColor: "#269B58",
  },

  pendingDot: {
    backgroundColor: "#D89A9F",
  },

  syncText: {
    color: "#888888",
    fontSize: 8,
  },

  completedLabel: {
    color: "#269B58",
    fontSize: 7,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  failedLabel: {
    color: COLORS.red,
    fontSize: 7,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  // LOADING

  stateContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 50,
    paddingHorizontal: 20,
  },

  stateText: {
    color: COLORS.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 11,
    lineHeight: 17,
  },

  // EMPTY STATE

  emptyContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    padding: 22,
    marginBottom: 25,
  },

  emptyIcon: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: COLORS.redSoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },

  emptyTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 10,
  },

  emptyDescription: {
    color: COLORS.muted,
    fontSize: 9,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 7,
  },

  retryButton: {
    backgroundColor: COLORS.red,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginTop: 15,
  },

  retryButtonText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "800",
  },

  addTaskButton: {
    backgroundColor: COLORS.red,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginTop: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  addTaskButtonText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "800",
  },
});
