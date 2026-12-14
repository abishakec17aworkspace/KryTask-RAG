
import React, {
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
} from "react-native";

import { useRouter } from "expo-router";

import {
  Sparkles,
  X,
  ArrowUpRight,
  Clock3,
  Flag,
  CalendarCheck,
  CheckCircle2,
  MessageCircle,
} from "lucide-react-native";

// --------------------------------------------------
// THEME
// --------------------------------------------------

const COLORS = {
  red: "#f04452",
  redDark: "#D93645",
  white: "#FFFFFF",
  background: "#111113",
  card: "#1B1B1F",
  cardInner: "#222226",
  border: "rgba(255,255,255,0.09)",
  muted: "#A1A1AA",
  darkMuted: "#686870",
};

// --------------------------------------------------
// QUICK BALL SETTINGS
// --------------------------------------------------

const BUTTON_SIZE = 46;
const EDGE = 8;
const VISIBLE_PART = 18;

// --------------------------------------------------
// TASK TYPE
// --------------------------------------------------

type Task = {
  id: string;
  title: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  priority: "Low" | "Medium" | "High" | "Urgent";
  completed: boolean;
};

// --------------------------------------------------
// DATE HELPER
// --------------------------------------------------

const getLocalDate = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// --------------------------------------------------
// SAMPLE TASK DATA
// --------------------------------------------------

const demoTasks: Task[] = [
  {
    id: "1",
    title: "Complete API Integration",
    description: "Finish connecting the frontend with backend APIs.",
    date: getLocalDate(),
    startTime: "10:00",
    endTime: "12:00",
    priority: "Urgent",
    completed: false,
  },
  {
    id: "2",
    title: "Work on Dashboard UI",
    description: "Improve the dashboard layout and responsiveness.",
    date: getLocalDate(),
    startTime: "14:00",
    endTime: "15:30",
    priority: "High",
    completed: false,
  },
  {
    id: "3",
    title: "Review Project Progress",
    description: "Review completed work and plan the next steps.",
    date: getLocalDate(),
    startTime: "17:00",
    endTime: "18:00",
    priority: "Medium",
    completed: false,
  },
];

// --------------------------------------------------
// SUGGESTION TYPE
// --------------------------------------------------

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
// TIME HELPERS
// --------------------------------------------------

const getTimeInMinutes = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const getCurrentTimeInMinutes = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

const formatTime = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);

  const suffix = hours >= 12 ? "PM" : "AM";
  const formattedHours = hours % 12 || 12;

  return `${formattedHours}:${String(minutes).padStart(2, "0")} ${suffix}`;
};

// --------------------------------------------------
// GENERATE DAILY SUGGESTIONS
// --------------------------------------------------

const generateSuggestions = (allTasks: Task[]): Suggestion[] => {
  const today = getLocalDate();
  const currentTime = getCurrentTimeInMinutes();

  const todayTasks = allTasks.filter(
    (task) => task.date === today
  );

  const pendingTasks = todayTasks.filter(
    (task) => !task.completed
  );

  const completedTasks = todayTasks.filter(
    (task) => task.completed
  );

  const suggestions: Suggestion[] = [];

  const priorityOrder = {
    Urgent: 4,
    High: 3,
    Medium: 2,
    Low: 1,
  };

  // 1. PRIORITY SUGGESTION

  const priorityTask = [...pendingTasks].sort(
    (a, b) =>
      priorityOrder[b.priority] - priorityOrder[a.priority]
  )[0];

  if (priorityTask) {
    suggestions.push({
      id: "priority",
      title: "Focus on your top priority",
      message: `Your ${priorityTask.priority.toLowerCase()} priority task "${priorityTask.title}" should be your main focus today.`,
      category: "PRIORITY",
      time: formatTime(priorityTask.startTime),
      icon: "priority",
      color: COLORS.red,
    });
  } else {
    suggestions.push({
      id: "priority",
      title: "Your priorities are clear",
      message:
        "Review your upcoming tasks and decide what deserves your attention next.",
      category: "PRIORITY",
      icon: "priority",
      color: "#A1A1AA",
    });
  }

  // 2. UPCOMING TASK SUGGESTION

  const upcomingTask = [...pendingTasks]
    .filter(
      (task) =>
        getTimeInMinutes(task.startTime) > currentTime
    )
    .sort(
      (a, b) =>
        getTimeInMinutes(a.startTime) -
        getTimeInMinutes(b.startTime)
    )[0];

  if (upcomingTask) {
    suggestions.push({
      id: "upcoming",
      title: "Prepare for your next task",
      message: `"${upcomingTask.title}" is scheduled for ${formatTime(upcomingTask.startTime)}. Try to finish your current work before then.`,
      category: "UPCOMING",
      time: formatTime(upcomingTask.startTime),
      icon: "time",
      color: "#60A5FA",
    });
  } else if (pendingTasks.length > 0) {
    suggestions.push({
      id: "upcoming",
      title: "Keep your momentum going",
      message:
        "Your scheduled task times have passed. Review your remaining tasks and adjust your plan.",
      category: "SCHEDULE",
      icon: "time",
      color: "#60A5FA",
    });
  } else {
    suggestions.push({
      id: "upcoming",
      title: "No upcoming tasks",
      message: "You have no pending scheduled tasks for today.",
      category: "SCHEDULE",
      icon: "time",
      color: "#60A5FA",
    });
  }

  // 3. DAILY PROGRESS SUGGESTION

  if (todayTasks.length === 0) {
    suggestions.push({
      id: "progress",
      title: "Plan your day",
      message:
        "You don't have any tasks scheduled for today. Consider planning your next priorities.",
      category: "DAILY PLAN",
      icon: "calendar",
      color: "#A1A1AA",
    });
  } else if (pendingTasks.length === 0) {
    suggestions.push({
      id: "progress",
      title: "Amazing work today!",
      message:
        "You've completed all your tasks scheduled for today. Take a well-deserved break.",
      category: "COMPLETED",
      icon: "completed",
      color: "#4ADE80",
    });
  } else {
    suggestions.push({
      id: "progress",
      title: "Keep making progress",
      message: `You've completed ${completedTasks.length} of ${todayTasks.length} tasks today. Keep going and finish the remaining ${pendingTasks.length}.`,
      category: "PROGRESS",
      icon: "completed",
      color: "#4ADE80",
    });
  }

  return suggestions;
};

// --------------------------------------------------
// ICON HELPER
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
      return <Flag size={16} color={color} />;

    case "time":
      return <Clock3 size={16} color={color} />;

    case "calendar":
      return <CalendarCheck size={16} color={color} />;

    case "completed":
      return <CheckCircle2 size={16} color={color} />;
  }
};

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

export default function FloatingAISuggestions() {
  const router = useRouter();

  const {
    width: screenWidth,
    height: screenHeight,
  } = useWindowDimensions();

  const BOX_WIDTH = Math.min(350, screenWidth - 20);

  const [visible, setVisible] = useState(false);
  const [popupMounted, setPopupMounted] = useState(false);
  const [docked, setDocked] = useState(true);

  // INITIAL POSITION: RIGHT SIDE

  const [position, setPosition] = useState({
    x: screenWidth - VISIBLE_PART,
    y: Math.max(
      EDGE,
      screenHeight - BUTTON_SIZE - 150
    ),
  });

  const positionRef = useRef(position);

  positionRef.current = position;

  const dragStart = useRef({
    x: 0,
    y: 0,
  });

  const wasDragged = useRef(false);
  const closingRef = useRef(false);

  // POPUP ANIMATION

  const popupOpacity = useRef(
    new Animated.Value(0)
  ).current;

  const popupScale = useRef(
    new Animated.Value(0.94)
  ).current;

  // SUGGESTIONS

  const suggestions = useMemo(
    () => generateSuggestions(demoTasks),
    []
  );

  // --------------------------------------------------
  // POPUP OPEN ANIMATION
  // --------------------------------------------------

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

  // --------------------------------------------------
  // CLAMP POSITION
  // --------------------------------------------------

  const clampPosition = (x: number, y: number) => {
    return {
      x: Math.max(
        -BUTTON_SIZE + VISIBLE_PART,
        Math.min(x, screenWidth - VISIBLE_PART)
      ),

      y: Math.max(
        EDGE,
        Math.min(
          y,
          screenHeight - BUTTON_SIZE - EDGE
        )
      ),
    };
  };

  // --------------------------------------------------
  // DOCK TO NEAREST SCREEN EDGE
  // --------------------------------------------------

  const dockToNearestSide = (x: number, y: number) => {
    const dockLeft =
      x + BUTTON_SIZE / 2 < screenWidth / 2;

    const nextPosition = {
      x: dockLeft
        ? -BUTTON_SIZE + VISIBLE_PART
        : screenWidth - VISIBLE_PART,

      y: Math.max(
        EDGE,
        Math.min(
          y,
          screenHeight - BUTTON_SIZE - EDGE
        )
      ),
    };

    positionRef.current = nextPosition;

    setPosition(nextPosition);
    setDocked(true);
  };

  // --------------------------------------------------
  // OPEN SUGGESTIONS
  // --------------------------------------------------

  const openSuggestions = () => {
    if (visible || closingRef.current) return;

    setVisible(true);
    setPopupMounted(true);
  };

  // --------------------------------------------------
  // CLOSE SUGGESTIONS
  // --------------------------------------------------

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
        easing: Easing.in(Easing.ease),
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

  // --------------------------------------------------
  // PAN RESPONDER
  // --------------------------------------------------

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

  // --------------------------------------------------
  // FLOATING BUTTON PRESS
  // --------------------------------------------------

  const handleFloatingPress = () => {
    if (wasDragged.current) {
      wasDragged.current = false;
      return;
    }

    // IF POPUP IS OPEN: CLOSE IT

    if (visible) {
      closeSuggestions();
      return;
    }

    // IF QUICK BALL IS DOCKED: REVEAL IT

    if (docked) {
      const isLeft =
        positionRef.current.x < 0;

      const nextPosition = {
        ...positionRef.current,
        x: isLeft
          ? 0
          : screenWidth - BUTTON_SIZE,
      };

      positionRef.current = nextPosition;

      setPosition(nextPosition);
      setDocked(false);

      return;
    }

    // OPEN SUGGESTIONS

    openSuggestions();
  };

  // --------------------------------------------------
  // POPUP POSITION
  // --------------------------------------------------

  const popupHeight = Math.min(
    470,
    screenHeight - EDGE * 2
  );

  const popupLeft = Math.max(
    EDGE,
    Math.min(
      position.x + BUTTON_SIZE - BOX_WIDTH,
      screenWidth - BOX_WIDTH - EDGE
    )
  );

  const showAbove =
    position.y > popupHeight + 30;

  const popupTop = showAbove
    ? Math.max(
        EDGE,
        position.y - popupHeight - 15
      )
    : Math.max(
        EDGE,
        Math.min(
          screenHeight - popupHeight - EDGE,
          position.y + BUTTON_SIZE + 15
        )
      );

  // --------------------------------------------------
  // OPEN AI CHAT
  // --------------------------------------------------

  const openAIChat = () => {
    closeSuggestions();

    router.push("/(tabs)/ai-generation");
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <View
      style={styles.root}
      pointerEvents="box-none"
    >
      {/* BACKGROUND OVERLAY */}

      {popupMounted && (
        <Pressable
          style={styles.backgroundOverlay}
          onPress={closeSuggestions}
        />
      )}

      {/* AI SUGGESTIONS BOX */}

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
                  size={18}
                  color={COLORS.red}
                />
              </View>

              <View>
                <Text style={styles.headerTitle}>
                  AI Suggestions
                </Text>

                <Text style={styles.headerSubtitle}>
                  Your daily productivity guide
                </Text>
              </View>
            </View>

            <Pressable
              onPress={closeSuggestions}
              style={styles.closeButton}
              hitSlop={10}
            >
              <X
                size={17}
                color={COLORS.muted}
              />
            </Pressable>
          </View>

          {/* DATE */}

          <View style={styles.dateRow}>
            <CalendarCheck
              size={13}
              color={COLORS.red}
            />

            <Text style={styles.dateText}>
              {new Date().toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "short",
              })}
            </Text>

            <View style={styles.todayBadge}>
              <Text style={styles.todayBadgeText}>
                TODAY
              </Text>
            </View>
          </View>

          {/* SUGGESTIONS */}

          <ScrollView
            style={styles.suggestionScroll}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            {suggestions.map((item, index) => (
              <View
                key={item.id}
                style={styles.suggestionCard}
              >
                <View style={styles.cardTop}>
                  <View
                    style={[
                      styles.cardIcon,
                      {
                        backgroundColor: `${item.color}20`,
                      },
                    ]}
                  >
                    <SuggestionIcon
                      type={item.icon}
                      color={item.color}
                    />
                  </View>

                  <View style={styles.cardHeading}>
                    <Text style={styles.category}>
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

                <Text style={styles.cardMessage}>
                  {item.message}
                </Text>

                {item.time && (
                  <View style={styles.timeTag}>
                    <Clock3
                      size={11}
                      color={COLORS.red}
                    />

                    <Text style={styles.timeText}>
                      {item.time}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>

          {/* CHAT BUTTON */}

          <Pressable
            onPress={openAIChat}
            style={styles.chatButton}
          >
            <MessageCircle
              size={16}
              color={COLORS.white}
            />

            <Text style={styles.chatButtonText}>
              Ask Kry AI
            </Text>

            <ArrowUpRight
              size={15}
              color={COLORS.white}
            />
          </Pressable>

          {/* FOOTER */}

          <View style={styles.footer}>
            <Sparkles
              size={10}
              color={COLORS.red}
            />

            <Text style={styles.footerText}>
              Powered by Kry AI
            </Text>
          </View>

          {/* SPEECH POINTER */}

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

      {/* DRAGGABLE QUICK BALL */}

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

  // BACKGROUND OVERLAY

  backgroundOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.58)",
    zIndex: 1,
  },

  // QUICK BALL WRAPPER

  dragWrapper: {
    position: "absolute",
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    zIndex: 1002,
    elevation: 20,
  },

  // QUICK BALL

  floatingButton: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: COLORS.red,
    justifyContent: "center",
    alignItems: "center",
    elevation: 10,
    shadowColor: COLORS.red,
    shadowOffset: {
      width: 0,
      height: 4,
    },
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

  // SUGGESTION BOX

  suggestionBox: {
    position: "absolute",
    backgroundColor: "#171719",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.35)",
    borderRadius: 20,
    padding: 18,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 7,
    },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 15,
    zIndex: 1001,
  },

  // HEADER

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(240,68,82,0.13)",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },

  headerSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 4,
  },

  closeButton: {
    width: 31,
    height: 31,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.07)",
    alignItems: "center",
    justifyContent: "center",
  },

  // DATE

  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
    marginBottom: 11,
  },

  dateText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },

  todayBadge: {
    backgroundColor: "rgba(240,68,82,0.13)",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.18)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: "auto",
  },

  todayBadgeText: {
    color: COLORS.red,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.6,
  },

  // SUGGESTION SCROLL

  suggestionScroll: {
    maxHeight: 295,
  },

  // SUGGESTION CARDS

  suggestionCard: {
    backgroundColor: "#202023",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 13,
    padding: 12,
    marginBottom: 9,
  },

  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  cardIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  cardHeading: {
    flex: 1,
  },

  category: {
    color: COLORS.red,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.9,
    marginBottom: 4,
  },

  cardTitle: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "800",
  },

  number: {
    color: COLORS.darkMuted,
    fontSize: 11,
    fontWeight: "800",
  },

  cardMessage: {
    color: "#B4B4BC",
    fontSize: 10,
    lineHeight: 16,
    marginTop: 10,
  },

  timeTag: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    backgroundColor: "rgba(240,68,82,0.10)",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
    marginTop: 9,
  },

  timeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: "700",
  },

  // CHAT BUTTON

  chatButton: {
    height: 43,
    backgroundColor: COLORS.red,
    borderRadius: 11,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    marginTop: 5,
  },

  chatButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },

  // FOOTER

  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
    marginTop: 11,
  },

  footerText: {
    color: COLORS.darkMuted,
    fontSize: 9,
    fontWeight: "600",
  },

  // SPEECH POINTER

  pointer: {
    position: "absolute",
    width: 13,
    height: 13,
    backgroundColor: "#171719",
    borderColor: "rgba(240,68,82,0.35)",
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
