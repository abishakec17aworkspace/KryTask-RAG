import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  PanResponder,
  useWindowDimensions,
  Animated,
  Easing,
  ActivityIndicator,
} from "react-native";

import { useRouter } from "expo-router";

import { getDatabase } from "@/database/localDatabase";

import {
  Sparkles,
  X,
  ArrowUpRight,
  Clock3,
  Flag,
  CalendarCheck,
  CheckCircle2,
  MessageCircle,
  AlertCircle,
  Target,
} from "lucide-react-native";

// --------------------------------------------------
// THEME
// --------------------------------------------------

const COLORS = {
  red: "#F04452",
  redDark: "#D93645",
  white: "#FFFFFF",
  background: "#111113",
  card: "#1C1C20",
  border: "rgba(255,255,255,0.08)",
  muted: "#A1A1AA",
  darkMuted: "#686870",
  blue: "#60A5FA",
  green: "#4ADE80",
  orange: "#FBBF24",
};

const BUTTON_SIZE = 46;
const EDGE = 8;
const VISIBLE_PART = 18;

// --------------------------------------------------
// TYPES
// --------------------------------------------------

type Task = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  task_date: string;
  start_time: string;
  end_time: string;
  priority: string;
  status: string;
  is_deleted: number;
};

type Suggestion = {
  id: string;
  title: string;
  message: string;
  category: string;
  time?: string;
  icon: "priority" | "time" | "calendar" | "completed";
  color: string;
};

// --------------------------------------------------
// DATE AND TIME HELPERS
// --------------------------------------------------

const getLocalDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

const getTomorrowDate = () => {
  const date = new Date(`${getLocalDate()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};

const getTimeInMinutes = (time: string) => {
  if (!time) return 0;

  const [hours, minutes] = time.split(":").map(Number);

  return (hours || 0) * 60 + (minutes || 0);
};

const getCurrentTimeInMinutes = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const hours = Number(
    parts.find((part) => part.type === "hour")?.value ?? 0
  );

  const minutes = Number(
    parts.find((part) => part.type === "minute")?.value ?? 0
  );

  return hours * 60 + minutes;
};

const formatTime = (time: string) => {
  if (!time) return "Time not set";

  const [hours, minutes] = time.split(":").map(Number);

  const suffix = hours >= 12 ? "PM" : "AM";
  const formattedHours = hours % 12 || 12;

  return `${formattedHours}:${String(minutes).padStart(2, "0")} ${suffix}`;
};

const formatTaskDate = (dateString: string) => {
  if (dateString === getLocalDate()) return "Today";
  if (dateString === getTomorrowDate()) return "Tomorrow";

  const date = new Date(`${dateString}T00:00:00Z`);

  return date.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  });
};

// --------------------------------------------------
// PRIORITY HELPERS
// --------------------------------------------------

const normalizePriority = (priority: string) => {
  const value = priority?.toLowerCase() || "medium";

  if (value === "urgent") return "Urgent";
  if (value === "high") return "High";
  if (value === "low") return "Low";

  return "Medium";
};

const getPriorityValue = (priority: string) => {
  const values: Record<string, number> = {
    urgent: 4,
    high: 3,
    medium: 2,
    low: 1,
  };

  return values[priority?.toLowerCase()] || 2;
};

const isTaskCompleted = (task: Task) => {
  return task.status?.toLowerCase() === "completed";
};

// --------------------------------------------------
// FETCH TASKS FROM SQLITE
//
// Floating AI reads only local SQLite.
// Cloud synchronization is handled separately
// by the main Sync service.
// --------------------------------------------------

const fetchUpcomingTasks = async (
  userId: string
): Promise<Task[]> => {
  if (!userId) return [];

  const db = await getDatabase();
  const today = getLocalDate();

  return db.getAllAsync<Task>(
    `
    SELECT
      id,
      user_id,
      title,
      description,
      task_date,
      start_time,
      end_time,
      priority,
      status,
      is_deleted
    FROM tasks
    WHERE user_id = ?
      AND COALESCE(is_deleted, 0) = 0
      AND COALESCE(LOWER(status), 'pending') != 'completed'
      AND task_date >= ?
    ORDER BY task_date ASC, start_time ASC
    LIMIT 100
    `,
    [userId, today]
  );
};

// --------------------------------------------------
// GET NEXT TASKS FOR INTERNAL ANALYSIS
// --------------------------------------------------

const getNextTasks = (tasks: Task[]) => {
  const today = getLocalDate();

  return [...tasks]
    .filter((task) => {
      return (
        !isTaskCompleted(task) &&
        task.task_date >= today
      );
    })
    .sort((a, b) => {
      const dateCompare = a.task_date.localeCompare(b.task_date);

      if (dateCompare !== 0) return dateCompare;

      return (
        getTimeInMinutes(a.start_time) -
        getTimeInMinutes(b.start_time)
      );
    })
    .slice(0, 3);
};

// --------------------------------------------------
// GENERATE AI SUGGESTIONS
// --------------------------------------------------

const generateSuggestions = (
  nextTasks: Task[],
  allTasks: Task[]
): Suggestion[] => {
  const suggestions: Suggestion[] = [];

  const today = getLocalDate();
  const currentTime = getCurrentTimeInMinutes();

  const todayTasks = allTasks.filter(
    (task) => task.task_date === today
  );

  const completedTasks = todayTasks.filter(isTaskCompleted);

  const pendingToday = todayTasks.filter(
    (task) => !isTaskCompleted(task)
  );

  // 1. PRIORITY INSIGHT

  const highestPriorityTask = [...nextTasks].sort(
    (a, b) =>
      getPriorityValue(b.priority) -
      getPriorityValue(a.priority)
  )[0];

  if (highestPriorityTask) {
    const priority = normalizePriority(
      highestPriorityTask.priority
    );

    suggestions.push({
      id: "priority",
      title: "Focus on what matters most",
      message:
        priority === "Urgent"
          ? `"${highestPriorityTask.title}" is marked urgent. Give it your attention first and minimise distractions until you make progress.`
          : priority === "High"
          ? `"${highestPriorityTask.title}" has high priority. Try to finish this important work before moving on to less important activities.`
          : `A good starting point is "${highestPriorityTask.title}". Focus on one activity at a time instead of dividing your attention.`,
      category: "PRIORITY FOCUS",
      time: formatTime(highestPriorityTask.start_time),
      icon: "priority",
      color: COLORS.red,
    });
  } else {
    suggestions.push({
      id: "priority",
      title: "Create your next priority",
      message:
        "Your upcoming schedule is clear. Use this time to identify one meaningful goal and decide what deserves your attention next.",
      category: "PRIORITY FOCUS",
      icon: "priority",
      color: COLORS.red,
    });
  }

  // 2. TIME MANAGEMENT INSIGHT

  const upcomingTask = nextTasks.find((task) => {
    return (
      task.task_date > today ||
      getTimeInMinutes(task.start_time) > currentTime
    );
  });

  if (upcomingTask) {
    suggestions.push({
      id: "upcoming",
      title: "Prepare before you begin",
      message:
        `"${upcomingTask.title}" is coming up ${formatTaskDate(
          upcomingTask.task_date
        ).toLowerCase()} at ${formatTime(
          upcomingTask.start_time
        )}. Prepare your materials and give yourself enough time to get started.`,
      category: "TIME MANAGEMENT",
      time: formatTime(upcomingTask.start_time),
      icon: "time",
      color: COLORS.blue,
    });
  } else if (nextTasks.length > 0) {
    suggestions.push({
      id: "upcoming",
      title: "Review your schedule",
      message:
        "Some scheduled task times may have passed. Review your remaining work and adjust your timing so your day stays manageable.",
      category: "TIME MANAGEMENT",
      icon: "time",
      color: COLORS.blue,
    });
  } else {
    suggestions.push({
      id: "upcoming",
      title: "Make room to recharge",
      message:
        "There are no upcoming pending tasks. Take a short break or use this open time to plan something valuable for later.",
      category: "TIME MANAGEMENT",
      icon: "time",
      color: COLORS.blue,
    });
  }

  // 3. SCHEDULE AND BALANCE INSIGHT

  if (nextTasks.length >= 2) {
    const firstTask = nextTasks[0];
    const secondTask = nextTasks[1];

    if (firstTask.task_date === secondTask.task_date) {
      const gap =
        getTimeInMinutes(secondTask.start_time) -
        getTimeInMinutes(firstTask.end_time);

      if (gap >= 0 && gap <= 30) {
        suggestions.push({
          id: "schedule",
          title: "Give yourself transition time",
          message:
            `"${firstTask.title}" and "${secondTask.title}" are scheduled close together, with only ${gap} minutes between them. Prepare in advance so you can move smoothly between activities.`,
          category: "SMART PLANNING",
          icon: "calendar",
          color: COLORS.orange,
        });
      } else {
        suggestions.push({
          id: "schedule",
          title: "Balance work and breaks",
          message:
            `After "${firstTask.title}", give yourself a little breathing room before "${secondTask.title}". A short break can help you return with better focus.`,
          category: "SMART PLANNING",
          icon: "calendar",
          color: COLORS.orange,
        });
      }
    } else {
      suggestions.push({
        id: "schedule",
        title: "Stay one step ahead",
        message:
          `Your next activity after "${firstTask.title}" is "${secondTask.title}". Review what is coming next so you can finish your current work without rushing.`,
        category: "SMART PLANNING",
        icon: "calendar",
        color: COLORS.orange,
      });
    }
  } else if (nextTasks.length === 1) {
    suggestions.push({
      id: "schedule",
      title: "Protect your focus time",
      message:
        `"${nextTasks[0].title}" is your next scheduled activity. Avoid filling the time before it with too many extra commitments.`,
      category: "SMART PLANNING",
      icon: "calendar",
      color: COLORS.orange,
    });
  } else if (todayTasks.length > 0 && pendingToday.length === 0) {
    suggestions.push({
      id: "schedule",
      title: "Celebrate your progress",
      message:
        `You've completed all ${completedTasks.length} tasks scheduled for today. Take a moment to recognise your progress and recharge.`,
      category: "DAILY PROGRESS",
      icon: "completed",
      color: COLORS.green,
    });
  } else {
    suggestions.push({
      id: "schedule",
      title: "Build a simple plan",
      message:
        "A little planning can make tomorrow easier. Identify your most important activity and give it a realistic place in your schedule.",
      category: "SMART PLANNING",
      icon: "calendar",
      color: COLORS.orange,
    });
  }

  return suggestions;
};

// --------------------------------------------------
// SUGGESTION ICON
// --------------------------------------------------

const SuggestionIcon = ({
  type,
  color,
}: {
  type: Suggestion["icon"];
  color: string;
}) => {
  switch (type) {
    case "priority":
      return <Flag size={19} color={color} />;

    case "time":
      return <Clock3 size={19} color={color} />;

    case "calendar":
      return <CalendarCheck size={19} color={color} />;

    case "completed":
      return <CheckCircle2 size={19} color={color} />;
  }
};

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

type FloatingAISuggestionsProps = {
  userId: string;
};

export default function FloatingAISuggestions({
  userId,
}: FloatingAISuggestionsProps) {
  const router = useRouter();

  const {
    width: screenWidth,
    height: screenHeight,
  } = useWindowDimensions();

  const BOX_WIDTH = Math.min(370, screenWidth - 20);

  const [visible, setVisible] = useState(false);
  const [popupMounted, setPopupMounted] = useState(false);
  const [docked, setDocked] = useState(true);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [position, setPosition] = useState({
    x: screenWidth - VISIBLE_PART,
    y: Math.max(EDGE, screenHeight - BUTTON_SIZE - 150),
  });

  const positionRef = useRef(position);
  positionRef.current = position;

  const dragStart = useRef({ x: 0, y: 0 });
  const wasDragged = useRef(false);
  const closingRef = useRef(false);
  const loadingRef = useRef(false);

  // ------------------------------------------------
  // ANIMATION
  // ------------------------------------------------

  const popupOpacity = useRef(
    new Animated.Value(0)
  ).current;

  const popupScale = useRef(
    new Animated.Value(0.94)
  ).current;

  // ------------------------------------------------
  // LOAD TASKS FROM LOCAL SQLITE
  // ------------------------------------------------

  const loadTasks = useCallback(async () => {
    if (!userId) {
      setTasks([]);
      setLoadError("User information is unavailable.");
      return;
    }

    if (loadingRef.current) return;

    loadingRef.current = true;

    try {
      setLoading(true);
      setLoadError("");

      // Read tasks directly from local SQLite.
      // The main Sync service handles cloud synchronization.
      const result = await fetchUpcomingTasks(userId);

      setTasks(result);

      console.log(
        "FLOATING AI TASKS LOADED FROM SQLITE:",
        result.length
      );
    } catch (error) {
      console.error("FLOATING AI LOAD ERROR:", error);

      setLoadError(
        "Unable to load your suggestions. Please try again."
      );
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [userId]);

  // Initial local task loading

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  // ------------------------------------------------
  // GENERATE SUGGESTIONS
  // ------------------------------------------------

  const nextTasks = useMemo(
    () => getNextTasks(tasks),
    [tasks]
  );

  const suggestions = useMemo(
    () => generateSuggestions(nextTasks, tasks),
    [nextTasks, tasks]
  );

  // ------------------------------------------------
  // OPEN ANIMATION
  // ------------------------------------------------

  useEffect(() => {
    if (!popupMounted) return;

    closingRef.current = false;

    popupOpacity.setValue(0);
    popupScale.setValue(0.94);

    Animated.parallel([
      Animated.timing(popupOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),

      Animated.spring(popupScale, {
        toValue: 1,
        speed: 18,
        bounciness: 4,
        useNativeDriver: true,
      }),
    ]).start();
  }, [popupMounted, popupOpacity, popupScale]);

  // ------------------------------------------------
  // POSITION HELPERS
  // ------------------------------------------------

  const clampPosition = (x: number, y: number) => ({
    x: Math.max(
      -BUTTON_SIZE + VISIBLE_PART,
      Math.min(x, screenWidth - VISIBLE_PART)
    ),
    y: Math.max(
      EDGE,
      Math.min(y, screenHeight - BUTTON_SIZE - EDGE)
    ),
  });

  const dockToNearestSide = (x: number, y: number) => {
    const dockLeft = x + BUTTON_SIZE / 2 < screenWidth / 2;

    const nextPosition = {
      x: dockLeft
        ? -BUTTON_SIZE + VISIBLE_PART
        : screenWidth - VISIBLE_PART,
      y: Math.max(
        EDGE,
        Math.min(y, screenHeight - BUTTON_SIZE - EDGE)
      ),
    };

    positionRef.current = nextPosition;
    setPosition(nextPosition);
    setDocked(true);
  };

  // ------------------------------------------------
  // OPEN AND CLOSE
  // ------------------------------------------------

  const openSuggestions = () => {
    if (visible || closingRef.current) return;

    setVisible(true);
    setPopupMounted(true);

    // Refresh local SQLite tasks when opening the popup.
    loadTasks();
  };

  const closeSuggestions = () => {
    if (!popupMounted || closingRef.current) return;

    closingRef.current = true;

    Animated.parallel([
      Animated.timing(popupOpacity, {
        toValue: 0,
        duration: 170,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }),

      Animated.timing(popupScale, {
        toValue: 0.94,
        duration: 170,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (!finished) return;

      setVisible(false);
      setPopupMounted(false);

      dockToNearestSide(
        positionRef.current.x,
        positionRef.current.y
      );

      closingRef.current = false;
    });
  };

  // ------------------------------------------------
  // DRAGGING
  // ------------------------------------------------

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,

        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 5 ||
          Math.abs(gesture.dy) > 5,

        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.abs(gesture.dx) > 5 ||
          Math.abs(gesture.dy) > 5,

        onPanResponderGrant: () => {
          wasDragged.current = false;

          dragStart.current = {
            x: positionRef.current.x,
            y: positionRef.current.y,
          };
        },

        onPanResponderMove: (_, gesture) => {
          if (
            Math.abs(gesture.dx) > 5 ||
            Math.abs(gesture.dy) > 5
          ) {
            wasDragged.current = true;
          }

          const nextPosition = clampPosition(
            dragStart.current.x + gesture.dx,
            dragStart.current.y + gesture.dy
          );

          positionRef.current = nextPosition;

          setPosition(nextPosition);
          setDocked(false);
        },

        onPanResponderRelease: () => {
          if (wasDragged.current) {
            dockToNearestSide(
              positionRef.current.x,
              positionRef.current.y
            );
          }
        },

        onPanResponderTerminate: () => {
          if (wasDragged.current) {
            dockToNearestSide(
              positionRef.current.x,
              positionRef.current.y
            );
          }
        },

        onPanResponderTerminationRequest: () => false,
      }),
    [screenWidth, screenHeight]
  );

  // ------------------------------------------------
  // FLOATING BUTTON PRESS
  // ------------------------------------------------

  const handleFloatingPress = () => {
    if (wasDragged.current) {
      wasDragged.current = false;
      return;
    }

    if (visible) {
      closeSuggestions();
      return;
    }

    if (docked) {
      const isLeft = positionRef.current.x < 0;

      const nextPosition = {
        ...positionRef.current,
        x: isLeft ? 0 : screenWidth - BUTTON_SIZE,
      };

      positionRef.current = nextPosition;
      setPosition(nextPosition);
      setDocked(false);

      return;
    }

    openSuggestions();
  };

  // ------------------------------------------------
  // POPUP POSITION
  // ------------------------------------------------

  const popupHeight = Math.min(
    570,
    screenHeight - EDGE * 2
  );

  const popupLeft = Math.max(
    EDGE,
    Math.min(
      position.x + BUTTON_SIZE - BOX_WIDTH,
      screenWidth - BOX_WIDTH - EDGE
    )
  );

  const showAbove = position.y > popupHeight + 30;

  const popupTop = showAbove
    ? Math.max(EDGE, position.y - popupHeight - 15)
    : Math.max(
        EDGE,
        Math.min(
          screenHeight - popupHeight - EDGE,
          position.y + BUTTON_SIZE + 15
        )
      );

  // ------------------------------------------------
  // OPEN CHAT
  // ------------------------------------------------

  const openAIChat = () => {
    closeSuggestions();
    router.push("/(tabs)/ai-generation");
  };

  // ------------------------------------------------
  // RENDER
  // ------------------------------------------------

  return (
    <View
      style={styles.root}
      pointerEvents="box-none"
    >
      {/* OVERLAY */}

      {popupMounted && (
        <Pressable
          style={styles.backgroundOverlay}
          onPress={closeSuggestions}
        />
      )}

      {/* AI SUGGESTIONS PANEL */}

      {popupMounted && (
        <Animated.View
          style={[
            styles.suggestionBox,
            {
              width: BOX_WIDTH,
              left: popupLeft,
              top: popupTop,
              maxHeight: popupHeight,
              opacity: popupOpacity,
              transform: [{ scale: popupScale }],
            },
          ]}
        >
          {/* HEADER */}

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIcon}>
                <Sparkles
                  size={20}
                  color={COLORS.red}
                />
              </View>

              <View>
                <Text style={styles.headerTitle}>
                  Kry AI Insights
                </Text>

                <Text style={styles.headerSubtitle}>
                  A little guidance for a better day
                </Text>
              </View>
            </View>

            <Pressable
              onPress={closeSuggestions}
              style={styles.closeButton}
              hitSlop={10}
            >
              <X
                size={18}
                color={COLORS.muted}
              />
            </Pressable>
          </View>

          {/* DATE AND SECTION */}

          <View style={styles.dateSection}>
            <View style={styles.dateRow}>
              <CalendarCheck
                size={14}
                color={COLORS.red}
              />

              <Text style={styles.dateText}>
                {new Date().toLocaleDateString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  weekday: "long",
                  day: "numeric",
                  month: "short",
                })}
              </Text>
            </View>

            <View style={styles.insightBadge}>
              <Sparkles
                size={10}
                color={COLORS.red}
              />

              <Text style={styles.insightBadgeText}>
                DAILY INSIGHTS
              </Text>
            </View>
          </View>

          {/* INTRODUCTION */}

          <View style={styles.introSection}>
            <View style={styles.introIcon}>
              <Target
                size={17}
                color={COLORS.red}
              />
            </View>

            <View style={styles.introContent}>
              <Text style={styles.introTitle}>
                Your productivity guide
              </Text>

              <Text style={styles.introText}>
                Small adjustments can make your day more focused and productive.
              </Text>
            </View>
          </View>

          {/* SUGGESTIONS ONLY */}

          <ScrollView
            style={styles.suggestionScroll}
            contentContainerStyle={styles.suggestionContent}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator
                  size="small"
                  color={COLORS.red}
                />

                <Text style={styles.loadingText}>
                  Preparing your insights...
                </Text>
              </View>
            ) : loadError ? (
              <View style={styles.emptyCard}>
                <AlertCircle
                  size={23}
                  color={COLORS.red}
                />

                <Text style={styles.emptyTitle}>
                  Insights unavailable
                </Text>

                <Text style={styles.emptyMessage}>
                  {loadError}
                </Text>

                <Pressable
                  onPress={loadTasks}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryText}>
                    Try again
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.suggestionHeading}>
                  <Text style={styles.sectionTitle}>
                    Recommended for you
                  </Text>

                  <Text style={styles.sectionCount}>
                    {suggestions.length} INSIGHTS
                  </Text>
                </View>

                {suggestions.map((item, index) => (
                  <View
                    key={item.id}
                    style={styles.suggestionCard}
                  >
                    {/* CARD HEADER */}

                    <View style={styles.cardTop}>
                      <View
                        style={[
                          styles.cardIcon,
                          {
                            backgroundColor: `${item.color}16`,
                            borderColor: `${item.color}30`,
                          },
                        ]}
                      >
                        <SuggestionIcon
                          type={item.icon}
                          color={item.color}
                        />
                      </View>

                      <View style={styles.cardHeading}>
                        <Text
                          style={[
                            styles.category,
                            { color: item.color },
                          ]}
                        >
                          {item.category}
                        </Text>

                        <Text style={styles.cardTitle}>
                          {item.title}
                        </Text>
                      </View>

                      <Text style={styles.number}>
                        0{index + 1}
                      </Text>
                    </View>

                    {/* CARD MESSAGE */}

                    <Text style={styles.cardMessage}>
                      {item.message}
                    </Text>

                    {/* OPTIONAL TIME */}

                    {item.time && (
                      <View style={styles.timeTag}>
                        <Clock3
                          size={12}
                          color={COLORS.red}
                        />

                        <Text style={styles.timeText}>
                          Suggested time: {item.time}
                        </Text>
                      </View>
                    )}

                    <View style={styles.cardBottomLine} />
                  </View>
                ))}
              </>
            )}
          </ScrollView>

          {/* ASK AI BUTTON */}

          <Pressable
            onPress={openAIChat}
            style={styles.chatButton}
          >
            <MessageCircle
              size={17}
              color={COLORS.white}
            />

            <Text style={styles.chatButtonText}>
              Ask Kry AI
            </Text>

            <ArrowUpRight
              size={16}
              color={COLORS.white}
            />
          </Pressable>

          {/* FOOTER */}

          <View style={styles.footer}>
            <Sparkles
              size={11}
              color={COLORS.red}
            />

            <Text style={styles.footerText}>
              Powered by Kry AI
            </Text>
          </View>

          {/* POINTER */}

          <View
            style={[
              styles.pointer,
              showAbove
                ? styles.pointerBelow
                : styles.pointerAbove,
              {
                left: Math.max(
                  18,
                  Math.min(
                    position.x +
                      BUTTON_SIZE / 2 -
                      popupLeft -
                      7,
                    BOX_WIDTH - 31
                  )
                ),
              },
            ]}
          />
        </Animated.View>
      )}

      {/* DRAGGABLE AI BALL */}

      <View
        {...panResponder.panHandlers}
        style={[
          styles.dragWrapper,
          {
            left: position.x,
            top: position.y,
          },
        ]}
      >
        <Pressable
          onPress={handleFloatingPress}
          style={[
            styles.floatingButton,
            visible && styles.floatingButtonActive,
          ]}
        >
          {visible ? (
            <X
              size={19}
              color={COLORS.white}
            />
          ) : (
            <Sparkles
              size={19}
              color={COLORS.white}
            />
          )}

          <View style={styles.floatingBadge}>
            <Text style={styles.floatingBadgeText}>
              AI
            </Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 1000,
    elevation: 20,
  },

  backgroundOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.58)",
    zIndex: 1,
  },

  // FLOATING BALL

  dragWrapper: {
    position: "absolute",
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    zIndex: 1002,
    elevation: 20,
  },

  floatingButton: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: COLORS.red,
    justifyContent: "center",
    alignItems: "center",
    elevation: 10,
    shadowColor: COLORS.red,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.20)",
  },

  floatingButtonActive: {
    backgroundColor: COLORS.redDark,
  },

  floatingBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: COLORS.white,
    borderWidth: 2,
    borderColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },

  floatingBadgeText: {
    color: COLORS.red,
    fontSize: 7,
    fontWeight: "900",
  },

  // MAIN PANEL

  suggestionBox: {
    position: "absolute",
    backgroundColor: "#171719",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.30)",
    borderRadius: 22,
    padding: 17,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 15,
    zIndex: 1001,
  },

  // HEADER

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },

  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(240,68,82,0.13)",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "900",
  },

  headerSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },

  closeButton: {
    width: 33,
    height: 33,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.07)",
    alignItems: "center",
    justifyContent: "center",
  },

  // DATE

  dateSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  dateText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
  },

  insightBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(240,68,82,0.10)",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.17)",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
  },

  insightBadgeText: {
    color: COLORS.red,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.5,
  },

  // INTRO

  introSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: "rgba(240,68,82,0.055)",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.12)",
    borderRadius: 13,
    padding: 13,
    marginTop: 15,
    marginBottom: 18,
  },

  introIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: "rgba(240,68,82,0.13)",
    alignItems: "center",
    justifyContent: "center",
  },

  introContent: {
    flex: 1,
  },

  introTitle: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "900",
    marginBottom: 5,
  },

  introText: {
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 16,
  },

  // SUGGESTIONS

  suggestionScroll: {
    flexGrow: 0,
    maxHeight: 350,
  },

  suggestionContent: {
    paddingBottom: 3,
  },

  suggestionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 13,
  },

  sectionTitle: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "900",
  },

  sectionCount: {
    color: COLORS.darkMuted,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.6,
  },

  // INDIVIDUAL SUGGESTION CARD

  suggestionCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingTop: 15,
    paddingBottom: 14,
    marginBottom: 12,
  },

  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  cardHeading: {
    flex: 1,
  },

  category: {
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.9,
    marginBottom: 5,
  },

  cardTitle: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 17,
  },

  number: {
    color: COLORS.darkMuted,
    fontSize: 11,
    fontWeight: "900",
  },

  cardMessage: {
    color: "#B9B9C1",
    fontSize: 11,
    lineHeight: 19,
    marginTop: 14,
    marginBottom: 3,
  },

  timeTag: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: "rgba(240,68,82,0.09)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    marginTop: 11,
  },

  timeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: "700",
  },

  cardBottomLine: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.045)",
    marginTop: 13,
  },

  // LOADING / ERROR

  loadingContainer: {
    paddingVertical: 35,
    alignItems: "center",
    gap: 12,
  },

  loadingText: {
    color: COLORS.muted,
    fontSize: 11,
  },

  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },

  emptyTitle: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "900",
  },

  emptyMessage: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 18,
    textAlign: "center",
  },

  retryButton: {
    backgroundColor: "rgba(240,68,82,0.14)",
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 9,
    marginTop: 5,
  },

  retryText: {
    color: COLORS.red,
    fontSize: 10,
    fontWeight: "900",
  },

  // CHAT BUTTON

  chatButton: {
    height: 46,
    backgroundColor: COLORS.red,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    marginTop: 15,
  },

  chatButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "900",
  },

  // FOOTER

  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },

  footerText: {
    color: COLORS.darkMuted,
    fontSize: 9,
    fontWeight: "700",
  },

  // POINTER

  pointer: {
    position: "absolute",
    width: 13,
    height: 13,
    backgroundColor: "#171719",
    borderColor: "rgba(240,68,82,0.30)",
    transform: [{ rotate: "45deg" }],
  },

  pointerBelow: {
    bottom: -7,
    borderRightWidth: 1,
    borderBottomWidth: 1,
  },

  pointerAbove: {
    top: -7,
    borderLeftWidth: 1,
    borderTopWidth: 1,
  },
});
