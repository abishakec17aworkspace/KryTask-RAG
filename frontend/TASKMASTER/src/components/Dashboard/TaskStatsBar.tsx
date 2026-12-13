
import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
} from "react-native";
import { useFocusEffect } from "expo-router";
import Svg, { Circle } from "react-native-svg";

import {
  DashboardTask,
  getDashboardTasks,
} from "@/services/dashboardTaskService";

const WHITE = "#FFFFFF";

const stats = [
  {
    key: "priority",
    label: "Priority",
    color: "#FFFFFF",
  },
  {
    key: "finished",
    label: "Finished",
    color: "#E5E5E5",
  },
  {
    key: "pending",
    label: "Pending",
    color: "#BDBDBD",
  },
  {
    key: "failed",
    label: "Failed",
    color: "#888888",
  },
] as const;

type StatsValues = {
  total: number;
  priority: number;
  finished: number;
  pending: number;
  failed: number;
};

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

  const progress = Math.min(Math.max(percentage, 0), 100);

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#383838"
          strokeWidth={strokeWidth}
          fill="none"
        />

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
            circumference - (progress / 100) * circumference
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

export default function TaskStatsBar() {
  const [tasks, setTasks] = useState<DashboardTask[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    try {
      const data = await getDashboardTasks();
      setTasks(data);
    } catch (error) {
      console.log("TASK STATISTICS ERROR:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [loadTasks])
  );

  const values: StatsValues = useMemo(() => {
    return {
      total: tasks.length,

      priority: tasks.filter((task) =>
        ["high", "urgent"].includes(task.priority?.toLowerCase())
      ).length,

      finished: tasks.filter(
        (task) => task.status?.toLowerCase() === "completed"
      ).length,

      pending: tasks.filter(
        (task) => task.status?.toLowerCase() === "pending"
      ).length,

      failed: tasks.filter(
        (task) => task.status?.toLowerCase() === "failed"
      ).length,
    };
  }, [tasks]);

  const getPercentage = (value: number) => {
    return values.total > 0
      ? Math.round((value / values.total) * 100)
      : 0;
  };

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <View>
          <Text style={styles.title}>Task Statistics</Text>

          <Text style={styles.description}>
            {loading
              ? "Loading your productivity..."
              : "Your productivity overview"}
          </Text>
        </View>

        <View style={styles.badge}>
          <View style={styles.liveDot} />

          <Text style={styles.badgeText}>
            OVERVIEW
          </Text>
        </View>
      </View>

      <View style={styles.statsLayout}>
        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>
            TOTAL TASKS
          </Text>

          <CircularProgress
            value={values.total}
            percentage={values.total > 0 ? 100 : 0}
            color={WHITE}
            size={105}
          />

          <Text style={styles.totalCaption}>
            Overall Activity
          </Text>
        </View>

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    marginVertical: 8,
  },

  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 11,
  },

  title: {
    color: WHITE,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.2,
  },

  description: {
    color: "#999999",
    fontSize: 9,
    marginTop: 3,
  },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#292929",
    borderWidth: 1,
    borderColor: "#454545",
  },

  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 5,
    backgroundColor: WHITE,
  },

  badgeText: {
    color: "#E5E5E5",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.7,
  },

  statsLayout: {
    flexDirection: "row",
    gap: 8,
    minHeight: 155,
  },

  totalCard: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 15,
    backgroundColor: "#171717",
    borderWidth: 1,
    borderColor: "#454545",
  },

  totalLabel: {
    color: "#E5E5E5",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.3,
    marginBottom: 6,
  },

  totalCaption: {
    color: "#A1A1AA",
    fontSize: 8,
    marginTop: 5,
  },

  grid: {
    flex: 1.25,
    minWidth: 0,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },

  gridCard: {
    width: "48%",
    flexGrow: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 5,
    borderRadius: 13,
    backgroundColor: "#202020",
    borderWidth: 1,
    borderColor: "#383838",
  },

  gridLabel: {
    color: "#E5E5E5",
    fontSize: 9,
    fontWeight: "700",
    marginTop: 4,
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

  value: {
    color: WHITE,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },

  percentage: {
    color: "#A1A1AA",
    fontSize: 7,
    marginTop: 1,
    fontWeight: "600",
  },
});
