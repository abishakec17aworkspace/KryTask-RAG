
import React, { useCallback, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import {
  useRouter,
  useFocusEffect,
} from "expo-router";

import {
  ArrowLeft,
  Bell,
  Clock3,
  CalendarDays,
  CircleCheck,
  Flag,
  Sparkles,
  Trash2,
  Inbox,
  X,
} from "lucide-react-native";

import { useAuth } from "@/context/AuthContext";

import {
  getLocalNotifications,
  deleteLocalNotification,
  clearLocalNotifications,
  type LocalNotification,
} from "@/services/notificationService";

// ============================================
// COLORS
// ============================================

const C = {
  background: "#080808",
  white: "#FFFFFF",
  text: "#18181B",
  secondary: "#52525B",
  muted: "#92929B",

  red: "#F04452",
  redLight: "#FFF0F1",

  green: "#16A36A",
  greenLight: "#EAF8F1",

  yellow: "#D69B20",
  yellowLight: "#FFF7E6",

  blue: "#3978D8",
  blueLight: "#EDF4FF",

  border: "#ECEDEF",
  delete: "#E5484D",

  headerText: "#FFFFFF",
  headerMuted: "#A1A1AA",
};

// ============================================
// HELPERS
// ============================================

function getRelativeTime(date: string) {
  const timestamp = new Date(date).getTime();

  if (Number.isNaN(timestamp)) return "";

  const difference = Math.max(0, Date.now() - timestamp);

  const minutes = Math.floor(difference / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (hours < 24) return `${hours} hr ago`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function getSectionName(date: string) {
  const notificationDate = new Date(date);

  if (Number.isNaN(notificationDate.getTime())) {
    return "EARLIER";
  }

  const today = new Date();

  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a: Date, b: Date) =>
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear();

  if (sameDay(notificationDate, today)) return "TODAY";

  if (sameDay(notificationDate, yesterday)) {
    return "YESTERDAY";
  }

  return notificationDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
  }).toUpperCase();
}

function getTypeColor(type: LocalNotification["type"]) {
  switch (type) {
    case "reminder":
      return { color: C.red, background: C.redLight };

    case "created":
      return { color: C.blue, background: C.blueLight };

    case "completed":
      return { color: C.green, background: C.greenLight };

    case "deadline":
      return { color: C.yellow, background: C.yellowLight };

    case "priority":
      return { color: C.red, background: C.redLight };

    default:
      return {
        color: C.secondary,
        background: "#F0F0F1",
      };
  }
}

// ============================================
// NOTIFICATION ICON
// ============================================

function NotificationIcon({
  type,
}: {
  type: LocalNotification["type"];
}) {
  const color = getTypeColor(type).color;

  switch (type) {
    case "reminder":
      return <Clock3 size={21} color={color} />;

    case "created":
      return <Sparkles size={21} color={color} />;

    case "completed":
      return <CircleCheck size={21} color={color} />;

    case "deadline":
      return <CalendarDays size={21} color={color} />;

    case "priority":
      return <Flag size={21} color={color} />;

    default:
      return <Bell size={21} color={color} />;
  }
}

function getTypeLabel(type: LocalNotification["type"]) {
  switch (type) {
    case "reminder":
      return "Reminder";
    case "created":
      return "New task";
    case "completed":
      return "Completed";
    case "deadline":
      return "Deadline";
    case "priority":
      return "Priority";
    default:
      return "Update";
  }
}

// ============================================
// NOTIFICATION CARD
// ============================================

function NotificationCard({
  item,
  onDelete,
}: {
  item: LocalNotification;
  onDelete: (id: string) => void;
}) {
  const typeStyle = getTypeColor(item.type);

  const isScheduled = item.is_delivered === 0;

  const scheduledTime = item.scheduled_at
    ? new Date(item.scheduled_at).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <View style={styles.notificationCard}>
      <View
        style={[
          styles.iconContainer,
          { backgroundColor: typeStyle.background },
        ]}
      >
        <NotificationIcon type={item.type} />
      </View>

      <View style={styles.notificationContent}>
        <View style={styles.titleRow}>
          <Text
            style={styles.notificationTitle}
            numberOfLines={2}
          >
            {item.title}
          </Text>

          <View
            style={[
              styles.typeBadge,
              { backgroundColor: typeStyle.background },
            ]}
          >
            <Text
              style={[
                styles.typeBadgeText,
                { color: typeStyle.color },
              ]}
            >
              {getTypeLabel(item.type)}
            </Text>
          </View>
        </View>

        <Text style={styles.notificationMessage}>
          {item.message}
        </Text>

        <View style={styles.bottomRow}>
          <View style={styles.timeRow}>
            <Clock3 size={12} color={C.muted} />

            <Text style={styles.timeText}>
              {isScheduled && scheduledTime
                ? `Scheduled ${scheduledTime}`
                : getRelativeTime(item.created_at)}
            </Text>
          </View>

          {isScheduled && (
            <View style={styles.upcomingBadge}>
              <Text style={styles.upcomingText}>
                Upcoming
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* CLEAR INDIVIDUAL NOTIFICATION */}

      <Pressable
        onPress={() => onDelete(item.id)}
        style={styles.deleteButton}
        hitSlop={8}
      >
        <X size={17} color="#E5484D" />
      </Pressable>
    </View>
  );
}

// ============================================
// MAIN SCREEN
// ============================================

export default function NotificationsScreen() {
  const router = useRouter();
  const { userId } = useAuth();

  const [notifications, setNotifications] = useState<
    LocalNotification[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ==========================================
  // LOAD NOTIFICATIONS
  // ==========================================

  const loadNotifications = useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const result = await getLocalNotifications(userId);
      setNotifications(result);
    } catch (error) {
      console.error("LOAD NOTIFICATIONS ERROR:", error);

      Alert.alert(
        "Error",
        "Unable to load notifications."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  // ==========================================
  // REFRESH
  // ==========================================

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadNotifications();
  };

  // ==========================================
  // DELETE INDIVIDUAL NOTIFICATION
  // ==========================================

  const handleDelete = async (id: string) => {
    if (!userId) return;

    try {
      await deleteLocalNotification(id, userId);

      setNotifications((previous) =>
        previous.filter((item) => item.id !== id)
      );
    } catch (error) {
      console.error("DELETE NOTIFICATION ERROR:", error);

      Alert.alert(
        "Error",
        "Unable to delete notification."
      );
    }
  };

  // ==========================================
  // CLEAR ALL NOTIFICATIONS
  // ==========================================

  const handleClearAll = () => {
    if (!notifications.length || !userId) return;

    Alert.alert(
      "Clear all notifications",
      "This will permanently remove all notifications.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Clear all",
          style: "destructive",
          onPress: async () => {
            try {
              await clearLocalNotifications(userId);
              setNotifications([]);
            } catch (error) {
              console.error("CLEAR NOTIFICATIONS ERROR:", error);

              Alert.alert(
                "Error",
                "Unable to clear notifications."
              );
            }
          },
        },
      ]
    );
  };

  // ==========================================
  // GROUP NOTIFICATIONS
  // ==========================================

  const groupedNotifications = notifications.reduce<
    Record<string, LocalNotification[]>
  >((groups, item) => {
    const section = getSectionName(item.created_at);

    if (!groups[section]) {
      groups[section] = [];
    }

    groups[section].push(item);

    return groups;
  }, {});

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={C.background}
      />

      <View style={styles.container}>
        {/* HEADER */}

        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <ArrowLeft size={21} color={C.headerText} />
          </Pressable>

          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>
              Notifications
            </Text>

            <Text style={styles.headerSubtitle}>
              Your latest task updates
            </Text>
          </View>

          {notifications.length > 0 && (
            <Pressable
              onPress={handleClearAll}
              style={styles.clearButton}
              hitSlop={8}
            >
              <Trash2 size={17} color={C.red} />
              <Text style={styles.clearButtonText}>
                Clear all
              </Text>
            </Pressable>
          )}
        </View>

        {/* NOTIFICATION LIST */}

        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator
              size="large"
              color={C.red}
            />

            <Text style={styles.loadingText}>
              Loading notifications...
            </Text>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.centerContainer}>
            <View style={styles.emptyIcon}>
              <Inbox size={32} color={C.red} />
            </View>

            <Text style={styles.emptyTitle}>
              You're all caught up
            </Text>

            <Text style={styles.emptyMessage}>
              Your task reminders and updates will appear here.
            </Text>

            <Pressable
              onPress={() => router.back()}
              style={styles.backToTasksButton}
            >
              <Text style={styles.backToTasksText}>
                Back to tasks
              </Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={C.red}
                colors={[C.red]}
              />
            }
          >
            {Object.entries(groupedNotifications).map(
              ([section, items]) => (
                <View
                  key={section}
                  style={styles.groupContainer}
                >
                  <View style={styles.sectionHeading}>
                    <Text style={styles.sectionTitle}>
                      {section}
                    </Text>

                    <Text style={styles.sectionCount}>
                      {items.length}
                    </Text>
                  </View>

                  {items.map((item) => (
                    <NotificationCard
                      key={item.id}
                      item={item}
                      onDelete={handleDelete}
                    />
                  ))}
                </View>
              )
            )}

          </ScrollView>
        )}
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
    backgroundColor: C.background,
  },

  container: {
    flex: 1,
    backgroundColor: C.background,
    paddingHorizontal: 18,
  },

  // HEADER

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 13,
    paddingBottom: 20,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#191919",
    borderWidth: 1,
    borderColor: "#292929",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  headerText: {
    flex: 1,
  },

  headerTitle: {
    color: C.headerText,
    fontSize: 21,
    fontWeight: "800",
  },

  headerSubtitle: {
    color: C.headerMuted,
    fontSize: 12,
    marginTop: 4,
  },

  clearButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 11,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#291416",
  },

  clearButtonText: {
    color: C.red,
    fontSize: 10,
    fontWeight: "800",
  },

  // LIST

  listContent: {
    paddingBottom: 35,
  },

  groupContainer: {
    marginBottom: 22,
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 11,
    gap: 8,
  },

  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
  },

  sectionCount: {
    color: "#888888",
    fontSize: 10,
    fontWeight: "600",
  },

  // NOTIFICATION CARDS

  notificationCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#ECEDEF",
    padding: 14,
    marginBottom: 9,
  },

  iconContainer: {
    width: 43,
    height: 43,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  notificationContent: {
    flex: 1,
    paddingTop: 1,
  },

  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 7,
  },

  notificationTitle: {
    color: "#18181B",
    fontSize: 13,
    fontWeight: "800",
    flexShrink: 1,
  },

  typeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
  },

  typeBadgeText: {
    fontSize: 9,
    fontWeight: "700",
  },

  notificationMessage: {
    color: "#52525B",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },

  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 11,
  },

  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  timeText: {
    color: "#92929B",
    fontSize: 10,
  },

  upcomingBadge: {
    backgroundColor: "#FFF7E6",
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 5,
  },

  upcomingText: {
    color: "#D69B20",
    fontSize: 8,
    fontWeight: "800",
  },

  // INDIVIDUAL CLEAR BUTTON

  deleteButton: {
    width: 29,
    height: 29,
    borderRadius: 9,
    backgroundColor: "#FFF0F1",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 7,
  },

  // EMPTY STATE

  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
    paddingBottom: 70,
  },

  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: "#291416",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },

  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },

  emptyMessage: {
    color: "#A1A1AA",
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
  },

  backToTasksButton: {
    marginTop: 20,
    paddingHorizontal: 18,
    paddingVertical: 11,
    backgroundColor: C.red,
    borderRadius: 10,
  },

  backToTasksText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },

  loadingText: {
    color: "#A1A1AA",
    fontSize: 12,
    marginTop: 12,
  },
});
