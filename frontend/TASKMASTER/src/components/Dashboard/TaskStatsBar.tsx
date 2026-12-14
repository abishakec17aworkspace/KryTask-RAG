
import React, { useCallback, useMemo, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from "react-native";

import { useFocusEffect } from "expo-router";
import Svg, { Circle } from "react-native-svg";

import {
  DashboardTask,
  getDashboardTasks,
  getIndiaDateString,
} from "@/services/dashboardTaskService";

// ============================================
// COLORS
// ============================================

const WHITE = "#FFFFFF";

const COLORS = {
  muted: "#85858F",
  red: "#F04452",
  green: "#38C98A",
  yellow: "#F5B942",
  track: "#35353D",
};

// ============================================
// STATISTICS CONFIGURATION
// ============================================

const stats = [
  {
    key: "priority",
    label: "Priority",
    color: WHITE,
  },
  {
    key: "finished",
    label: "Completed",
    color: COLORS.green,
  },
  {
    key: "pending",
    label: "Pending",
    color: COLORS.yellow,
  },
  {
    key: "failed",
    label: "Failed",
    color: COLORS.red,
  },
] as const;

type StatsValues = {
  total: number;
  priority: number;
  finished: number;
  pending: number;
  failed: number;
};

// ============================================
// CIRCULAR PROGRESS
// ============================================

function CircularProgress({
  value,
  percentage,
  color,
  size,
}: {
  value: number;
  percentage: number;
  color: string;
  size: number;
}) {
  const strokeWidth = size * 0.085;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const progress = Math.min(
    Math.max(percentage, 0),
    100
  );

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {/* BACKGROUND TRACK */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={COLORS.track}
          strokeWidth={strokeWidth}
          fill="none"
        />

        {/* PROGRESS CIRCLE */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={
            circumference -
            (progress / 100) * circumference
          }
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>

      <View style={styles.circleCenter}>
        <Text
          style={[
            styles.value,
            { fontSize: size * 0.25 },
          ]}
        >
          {value}
        </Text>

        <Text style={styles.percentage}>
          {percentage}%
        </Text>
      </View>
    </View>
  );
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function TaskStatsBar() {
  const [tasks, setTasks] = useState<DashboardTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // ==========================================
  // LOAD TASKS
  // ==========================================

  const loadTasks = useCallback(async () => {
    try {
      setError(false);

      const data = await getDashboardTasks();

      setTasks(data);
    } catch (err) {
      console.log("TODAY TASK STATISTICS ERROR:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [loadTasks])
  );

  // ==========================================
  // FILTER TODAY'S TASKS
  // ==========================================

  const today = getIndiaDateString();

  const todayTasks = useMemo(() => {
    return tasks.filter(
      (task) => task.task_date === today
    );
  }, [tasks, today]);

  // ==========================================
  // CALCULATE STATISTICS
  // ==========================================

  const values: StatsValues = useMemo(() => {
    const completed = todayTasks.filter(
      (task) =>
        task.status?.toLowerCase() === "completed"
    ).length;

    const failed = todayTasks.filter(
      (task) =>
        task.status?.toLowerCase() === "failed"
    ).length;

    const pending = todayTasks.filter((task) => {
      const status = task.status?.toLowerCase();

      return (
        status !== "completed" &&
        status !== "failed"
      );
    }).length;

    const priority = todayTasks.filter(
      (task) =>
        ["high", "urgent"].includes(
          task.priority?.toLowerCase() || ""
        )
    ).length;

    return {
      total: todayTasks.length,
      priority,
      finished: completed,
      pending,
      failed,
    };
  }, [todayTasks]);

  // ==========================================
  // PERCENTAGE
  // ==========================================

  const getPercentage = (value: number) => {
    return values.total > 0
      ? Math.round((value / values.total) * 100)
      : 0;
  };

  // ==========================================
  // DATE LABEL
  // ==========================================

  const dateLabel = new Date().toLocaleDateString(
    "en-IN",
    {
      weekday: "long",
      day: "numeric",
      month: "short",
      timeZone: "Asia/Kolkata",
    }
  );

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <View style={styles.container}>

      {/* HEADER */}

      <View style={styles.heading}>
        <View>
          <Text style={styles.title}>
            Today's Task Statistics
          </Text>

          <Text style={styles.description}>
            {loading
              ? "Loading today's tasks..."
              : dateLabel}
          </Text>
        </View>

        <View style={styles.badge}>
          <View style={styles.liveDot} />

          <Text style={styles.badgeText}>
            TODAY
          </Text>
        </View>
      </View>

      {/* LOADING */}

      {loading ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator
            size="small"
            color={COLORS.red}
          />

          <Text style={styles.stateText}>
            Analyzing today's tasks...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.stateContainer}>
          <Text style={styles.errorText}>
            Unable to load today's statistics.
          </Text>
        </View>
      ) : (
        <>
          {/* STATISTICS */}

          <View style={styles.statsLayout}>

            {/* TOTAL CIRCLE */}

            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>
                TODAY'S TASKS
              </Text>

              <CircularProgress
                value={values.total}
                percentage={values.total > 0 ? 100 : 0}
                color={WHITE}
                size={105}
              />

              <Text style={styles.totalCaption}>
                Scheduled Today
              </Text>
            </View>

            {/* FOUR SMALL CIRCLES */}

            <View style={styles.grid}>
              {stats.map((stat) => {
                const value = values[stat.key];

                return (
                  <View
                    key={stat.key}
                    style={styles.gridCard}
                  >
                    <CircularProgress
                      value={value}
                      percentage={getPercentage(value)}
                      color={stat.color}
                      size={59}
                    />

                    <Text style={styles.gridLabel}>
                      {stat.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* FOOTER */}

          <View style={styles.footer}>
            {values.total === 0 ? (
              <Text style={styles.footerText}>
                No tasks scheduled for today.
              </Text>
            ) : (
              <Text style={styles.footerText}>
                {values.finished} of {values.total} tasks completed today
              </Text>
            )}
          </View>
        </>
      )}
    </View>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  container: {
    width: "100%",
    marginVertical: 5,
    backgroundColor: "transparent",
  },

  // HEADER

  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 17,
  },

  title: {
    color: WHITE,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.2,
  },

  description: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 4,
  },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#45454D",
  },

  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 5,
    backgroundColor: COLORS.green,
  },

  badgeText: {
    color: WHITE,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.7,
  },

  // CIRCLE LAYOUT

  statsLayout: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 155,
    backgroundColor: "transparent",
  },

  totalCard: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    backgroundColor: "transparent",
    borderWidth: 0,
  },

  totalLabel: {
    color: "#D4D4D8",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
    marginBottom: 8,
  },

  totalCaption: {
    color: COLORS.muted,
    fontSize: 8,
    marginTop: 7,
  },

  // SMALL CIRCLES

  grid: {
    flex: 1.25,
    minWidth: 0,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    alignItems: "center",
    rowGap: 13,
    backgroundColor: "transparent",
  },

  gridCard: {
    width: "48%",
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 3,
    backgroundColor: "transparent",
    borderWidth: 0,
  },

  gridLabel: {
    color: "#D4D4D8",
    fontSize: 9,
    fontWeight: "700",
    marginTop: 6,
  },

  // CIRCLE CENTER

  circleCenter: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },

  value: {
    color: WHITE,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },

  percentage: {
    color: COLORS.muted,
    fontSize: 7,
    marginTop: 1,
    fontWeight: "600",
  },

  // STATES

  stateContainer: {
    minHeight: 130,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    gap: 10,
  },

  stateText: {
    color: COLORS.muted,
    fontSize: 10,
  },

  errorText: {
    color: COLORS.red,
    fontSize: 11,
  },

  // FOOTER

  footer: {
    marginTop: 13,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#292930",
  },

  footerText: {
    color: COLORS.muted,
    fontSize: 9,
    textAlign: "center",
  },
});
