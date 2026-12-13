
import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flag,
  CheckCircle2,
  Clock3,
  ListTodo,
  Plus,
  Eye,
} from "lucide-react-native";

import {
  DashboardTask,
  getDashboardTasks,
  getIndiaDateString,
  parseLocalDate,
} from "@/services/dashboardTaskService";

const RED = "#F04452";

const MONTHS = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December",
];

const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

type DailyStats = {
  total: number;
  priority: number;
  completed: number;
  pending: number;
};

const EMPTY_STATS: DailyStats = {
  total: 0,
  priority: 0,
  completed: 0,
  pending: 0,
};

const getDateString = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

const getCalendarDays = (year: number, month: number) => {
  const firstDay = new Date(year, month, 1).getDay();
  const offset = (firstDay + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) => {
    const date = new Date(year, month, index - offset + 1);

    return {
      dateString: getDateString(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
      ),
      day: date.getDate(),
      isCurrentMonth: date.getMonth() === month,
    };
  });
};

const formatSelectedDate = (dateString: string) => {
  const date = parseLocalDate(dateString);

  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
  });
};

const getDailyStats = (tasks: DashboardTask[]): DailyStats => {
  return {
    total: tasks.length,
    priority: tasks.filter((task) =>
      ["high", "urgent"].includes(task.priority?.toLowerCase())
    ).length,
    completed: tasks.filter(
      (task) => task.status?.toLowerCase() === "completed"
    ).length,
    pending: tasks.filter(
      (task) => task.status?.toLowerCase() === "pending"
    ).length,
  };
};

export default function CalendarSection() {
  const router = useRouter();

  const todayString = getIndiaDateString();

  const [visibleYear, setVisibleYear] = useState(
    parseLocalDate(todayString).getFullYear()
  );
  const [visibleMonth, setVisibleMonth] = useState(
    parseLocalDate(todayString).getMonth()
  );
  const [selectedDate, setSelectedDate] = useState(todayString);

  const [tasks, setTasks] = useState<DashboardTask[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    try {
      const data = await getDashboardTasks();
      setTasks(data);
    } catch (error) {
      console.log("CALENDAR TASK LOAD ERROR:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [loadTasks])
  );

  const calendarDays = useMemo(
    () => getCalendarDays(visibleYear, visibleMonth),
    [visibleYear, visibleMonth]
  );

  const tasksByDate = useMemo(() => {
    const grouped: Record<string, DashboardTask[]> = {};

    tasks.forEach((task) => {
      if (!grouped[task.task_date]) {
        grouped[task.task_date] = [];
      }

      grouped[task.task_date].push(task);
    });

    return grouped;
  }, [tasks]);

  const selectedTasks = tasksByDate[selectedDate] || [];

  const selectedStats = useMemo(
    () => getDailyStats(selectedTasks),
    [selectedTasks]
  );

  const completion = selectedStats.total > 0
    ? Math.round(
        (selectedStats.completed / selectedStats.total) * 100
      )
    : 0;

  const changeMonth = (direction: number) => {
    const date = new Date(visibleYear, visibleMonth + direction, 1);

    setVisibleYear(date.getFullYear());
    setVisibleMonth(date.getMonth());

    setSelectedDate(
      getDateString(
        date.getFullYear(),
        date.getMonth(),
        1
      )
    );
  };

  const handleDateSelect = (dateString: string) => {
    const date = parseLocalDate(dateString);

    setSelectedDate(dateString);
    setVisibleYear(date.getFullYear());
    setVisibleMonth(date.getMonth());
  };

  const handleAddTask = () => {
    router.push({
      pathname: "/add-task",
      params: { date: selectedDate },
    });
  };

  const handleViewTasks = () => {
    router.push("/(tabs)/tasks" as any);
  };

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <CalendarDays size={19} color={RED} />
          <Text style={styles.sectionTitle}>Calendar Overview</Text>
        </View>

        <Text style={styles.subtitle}>Daily activity</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.monthHeader}>
          <View>
            <Text style={styles.monthTitle}>
              {MONTHS[visibleMonth]} {visibleYear}
            </Text>

            <Text style={styles.monthSubtitle}>
              Select a date to view task statistics
            </Text>
          </View>

          <View style={styles.navigation}>
            <Pressable
              style={({ pressed }) => [
                styles.arrow,
                pressed && styles.pressed,
              ]}
              onPress={() => changeMonth(-1)}
            >
              <ChevronLeft size={19} color="#FFFFFF" />
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.arrow,
                pressed && styles.pressed,
              ]}
              onPress={() => changeMonth(1)}
            >
              <ChevronRight size={19} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((day) => (
            <View key={day} style={styles.weekCell}>
              <Text style={styles.weekText}>{day}</Text>
            </View>
          ))}
        </View>

        <View style={styles.dateGrid}>
          {calendarDays.map((item) => {
            const isSelected = item.dateString === selectedDate;
            const isToday = item.dateString === todayString;
            const hasTasks = Boolean(tasksByDate[item.dateString]?.length);

            return (
              <View key={item.dateString} style={styles.dateCell}>
                <Pressable
                  onPress={() => handleDateSelect(item.dateString)}
                  style={[
                    styles.dateButton,
                    isSelected && styles.selectedDate,
                    isToday && !isSelected && styles.todayDate,
                  ]}
                >
                  <Text
                    style={[
                      styles.dateText,
                      !item.isCurrentMonth && styles.otherMonthText,
                      isSelected && styles.selectedDateText,
                      isToday && !isSelected && styles.todayText,
                    ]}
                  >
                    {item.day}
                  </Text>

                  <View
                    style={[
                      styles.dot,
                      hasTasks && styles.taskDot,
                      isSelected && hasTasks && styles.selectedDot,
                    ]}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statsHeader}>
            <View>
              <Text style={styles.selectedDateTitle}>
                {formatSelectedDate(selectedDate)}
              </Text>

              <Text style={styles.selectedDateSubtitle}>
                {loading ? "Loading task data..." : "Daily task overview"}
              </Text>
            </View>

            <View style={styles.totalBadge}>
              <Text style={styles.totalNumber}>
                {String(selectedStats.total).padStart(2, "0")}
              </Text>

              <Text style={styles.totalLabel}>TOTAL</Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <StatItem
              icon={<Flag size={13} color="#FF6974" />}
              label="Priority"
              value={selectedStats.priority}
              color="#FF6974"
            />

            <StatItem
              icon={<CheckCircle2 size={13} color="#FFFFFF" />}
              label="Completed"
              value={selectedStats.completed}
              color="#FFFFFF"
            />

            <StatItem
              icon={<Clock3 size={13} color={RED} />}
              label="Pending"
              value={selectedStats.pending}
              color={RED}
            />

            <StatItem
              icon={<ListTodo size={13} color="#D4D4D8" />}
              label="Progress"
              value={`${completion}%`}
              color="#D4D4D8"
            />
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${completion}%` },
              ]}
            />
          </View>

          {!loading && selectedStats.total === 0 && (
            <Text style={styles.emptyText}>
              No tasks scheduled for this date.
            </Text>
          )}

          <View style={styles.actionButtons}>
            <Pressable
              style={({ pressed }) => [
                styles.viewTasksButton,
                pressed && styles.viewTasksPressed,
              ]}
              onPress={handleViewTasks}
            >
              <Eye size={16} color="#FFFFFF" />
              <Text style={styles.viewTasksText}>View Tasks</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.addTaskButton,
                pressed && styles.addTaskPressed,
              ]}
              onPress={handleAddTask}
            >
              <Plus size={16} color="#FFFFFF" />
              <Text style={styles.addTaskText}>Add Task</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

type StatItemProps = {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  color: string;
};

function StatItem({ icon, label, value, color }: StatItemProps) {
  return (
    <View style={styles.statBox}>
      <View style={styles.statHeading}>
        {icon}
        <Text style={styles.statLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>

      <Text style={[styles.statValue, { color }]}>
        {typeof value === "number"
          ? String(value).padStart(2, "0")
          : value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 18,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 9,
    marginBottom: 13,
    paddingHorizontal: 3,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  subtitle: {
    color: "#929292",
    fontSize: 11,
  },
  card: {
    backgroundColor: "#111113",
    borderRadius: 19,
    padding: 10,
    paddingTop: 17,
    borderWidth: 1,
    borderColor: "#303034",
  },
  monthHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 3,
    marginBottom: 18,
  },
  monthTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  monthSubtitle: {
    color: "#929292",
    fontSize: 10,
    marginTop: 5,
  },
  navigation: {
    flexDirection: "row",
    gap: 8,
  },
  arrow: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#242426",
    borderWidth: 1,
    borderColor: "#454549",
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    backgroundColor: "#3A1B20",
    borderColor: RED,
  },
  weekRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  weekCell: {
    width: `${100 / 7}%`,
    alignItems: "center",
    height: 20,
    justifyContent: "center",
  },
  weekText: {
    color: "#88888F",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  dateGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  dateCell: {
    width: `${100 / 7}%`,
    alignItems: "center",
    paddingVertical: 2,
  },
  dateButton: {
    width: 38,
    height: 43,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  dateText: {
    color: "#F5F5F5",
    fontSize: 13,
    fontWeight: "600",
  },
  otherMonthText: {
    color: "#505055",
  },
  selectedDate: {
    backgroundColor: RED,
    borderWidth: 1,
    borderColor: "#FF7A84",
    shadowColor: RED,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 7,
    elevation: 5,
  },
  selectedDateText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  todayDate: {
    borderWidth: 1,
    borderColor: RED,
  },
  todayText: {
    color: "#FF6974",
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "transparent",
  },
  taskDot: {
    backgroundColor: RED,
  },
  selectedDot: {
    backgroundColor: "#FFFFFF",
  },
  statsContainer: {
    marginTop: 16,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "#303034",
  },
  statsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 13,
    paddingHorizontal: 3,
  },
  selectedDateTitle: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  selectedDateSubtitle: {
    color: "#929292",
    fontSize: 10,
    marginTop: 4,
  },
  totalBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#35191D",
    borderWidth: 1,
    borderColor: "#713039",
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  totalNumber: {
    color: "#FF6974",
    fontSize: 14,
    fontWeight: "800",
  },
  totalLabel: {
    color: "#D0A0A4",
    fontSize: 8,
    fontWeight: "700",
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
  },
  statBox: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#1D1D20",
    borderRadius: 11,
    paddingVertical: 11,
    paddingHorizontal: 7,
    borderWidth: 1,
    borderColor: "#353539",
  },
  statHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statLabel: {
    color: "#A1A1AA",
    fontSize: 8,
    flexShrink: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 6,
  },
  progressTrack: {
    height: 5,
    borderRadius: 10,
    backgroundColor: "#343438",
    overflow: "hidden",
    marginTop: 14,
  },
  progressFill: {
    height: "100%",
    borderRadius: 10,
    backgroundColor: RED,
  },
  emptyText: {
    color: "#929292",
    fontSize: 10,
    marginTop: 9,
  },
  actionButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 17,
  },
  viewTasksButton: {
    flex: 1,
    backgroundColor: "#29292C",
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#505055",
    paddingVertical: 13,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
  },
  viewTasksPressed: {
    backgroundColor: "#38383C",
    transform: [{ scale: 0.98 }],
  },
  viewTasksText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  addTaskButton: {
    flex: 1,
    backgroundColor: RED,
    borderRadius: 11,
    paddingVertical: 13,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    shadowColor: RED,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  addTaskPressed: {
    backgroundColor: "#C92E3C",
    transform: [{ scale: 0.98 }],
  },
});
