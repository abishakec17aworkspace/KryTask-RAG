
import React, {
  useCallback,
  useMemo,
  useState,
} from "react";

import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
} from "react-native";

import { useFocusEffect } from "expo-router";
import { LineChart } from "react-native-gifted-charts";

import {
  DashboardTask,
  getDashboardTasks,
  getIndiaDateString,
  parseLocalDate,
} from "@/services/dashboardTaskService";

// ============================================
// COLORS
// ============================================

const RED = "#F04452";
const WHITE = "#FFFFFF";
const MUTED = "#A1A1AA";
const GRID = "#333333";

// ============================================
// TYPES
// ============================================

type WeeklyPoint = {
  value: number;
  label?: string;
};

// ============================================
// GET CURRENT WEEK DATES
// ============================================

function getWeekDates() {
  const todayString = getIndiaDateString();
  const today = parseLocalDate(todayString);

  const monday = new Date(today);
  const day = monday.getDay();

  const offset = day === 0 ? -6 : 1 - day;

  monday.setDate(monday.getDate() + offset);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);

    date.setDate(monday.getDate() + index);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const dayOfMonth = String(date.getDate()).padStart(2, "0");

    return {
      dateString: `${year}-${month}-${dayOfMonth}`,
      label: date.toLocaleDateString("en-US", {
        weekday: "short",
      }),
    };
  });
}

// ============================================
// COMPONENT
// ============================================

export default function WeeklyActivityChart() {
  const { width } = useWindowDimensions();

  const [tasks, setTasks] = useState<DashboardTask[]>([]);
  const [loading, setLoading] = useState(true);

  // ------------------------------------------
  // LOAD TASKS
  // ------------------------------------------

  const loadTasks = useCallback(async () => {
    try {
      const data = await getDashboardTasks();

      setTasks(data);
    } catch (error) {
      console.log("WEEKLY ACTIVITY ERROR:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [loadTasks])
  );

  // ------------------------------------------
  // WEEK DATES
  // ------------------------------------------

  const weekDates = useMemo(() => {
    return getWeekDates();
  }, []);

  // ------------------------------------------
  // WEEKLY TASKS
  // ------------------------------------------

  const weeklyTasks = useMemo(() => {
    const weekDateSet = new Set(
      weekDates.map((day) => day.dateString)
    );

    return tasks.filter((task) =>
      weekDateSet.has(task.task_date)
    );
  }, [tasks, weekDates]);

  // ------------------------------------------
  // COMPLETED DATA
  // ------------------------------------------

  const completedData: WeeklyPoint[] = useMemo(() => {
    return weekDates.map((day) => {
      const count = weeklyTasks.filter(
        (task) =>
          task.task_date === day.dateString &&
          task.status?.toLowerCase() === "completed"
      ).length;

      return {
        label: day.label,

        // Keep chart points above the zero baseline.
        value: Math.max(1, count),
      };
    });
  }, [weeklyTasks, weekDates]);

  // ------------------------------------------
  // PENDING DATA
  // ------------------------------------------

  const pendingData: WeeklyPoint[] = useMemo(() => {
    return weekDates.map((day) => {
      const count = weeklyTasks.filter(
        (task) =>
          task.task_date === day.dateString &&
          !["completed", "failed"].includes(
            task.status?.toLowerCase() || ""
          )
      ).length;

      return {
        value: Math.max(1, count),
      };
    });
  }, [weeklyTasks, weekDates]);

  // ------------------------------------------
  // CHART VALUES
  // ------------------------------------------

  const maxDataValue = Math.max(
    1,
    ...completedData.map((item) => item.value),
    ...pendingData.map((item) => item.value)
  );

  // Keep enough room above the highest data point.
  const maxValue = Math.max(4, maxDataValue + 1);

  const noOfSections = 4;
  const stepValue = Math.ceil(maxValue / noOfSections);
  const chartMaxValue = stepValue * noOfSections;

  const chartWidth = Math.max(240, width - 83);
  const spacing = (chartWidth - 30) / 6;

  // ------------------------------------------
  // UI
  // ------------------------------------------

  return (
    <View style={styles.card}>
      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>
            Weekly Activity
          </Text>

          <Text style={styles.subtitle}>
            {loading
              ? "Loading your activity..."
              : "Your weekly task progression"}
          </Text>
        </View>

        <Text style={styles.weekLabel}>
          This Week
        </Text>
      </View>

      {/* LEGEND */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendDot,
              { backgroundColor: WHITE },
            ]}
          />

          <Text style={styles.legendText}>
            Completed
          </Text>
        </View>

        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendDot,
              { backgroundColor: RED },
            ]}
          />

          <Text style={styles.legendText}>
            Pending
          </Text>
        </View>
      </View>

      {/* CHART */}
      <View style={styles.chartContainer}>
        <LineChart
          data={completedData}
          data2={pendingData}

          width={chartWidth}
          parentWidth={chartWidth}
          height={150}

          maxValue={chartMaxValue}
          noOfSections={noOfSections}
          stepValue={stepValue}

          // IMPORTANT:
          // Keep the bottom Y-axis baseline at zero.
          yAxisOffset={0.5}

          // Give the chart a little more top room.
          yAxisExtraHeight={10}

          spacing={spacing}
          initialSpacing={15}
          endSpacing={15}

          color1={WHITE}
          color2={RED}

          thickness={2.5}
          thickness2={2.5}

          dataPointsColor1={WHITE}
          dataPointsColor2={RED}
          dataPointsRadius={3}

          yAxisTextStyle={{
            color: MUTED,
            fontSize: 9,
          }}

          xAxisLabelTextStyle={{
            color: "#BDBDBD",
            fontSize: 10,
          }}

          yAxisLabelWidth={25}

          xAxisColor="#454545"
          xAxisThickness={1}

          yAxisColor="transparent"
          yAxisThickness={0}

          rulesColor={GRID}
          rulesType="solid"
          rulesThickness={1}

          hideDataPoints={false}
          curved

          isAnimated
          animationDuration={800}
        />
      </View>

      {/* EMPTY STATE */}
      {!loading && tasks.length === 0 && (
        <Text style={styles.emptyText}>
          Create tasks to see your weekly activity.
        </Text>
      )}
    </View>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: "#151518",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    overflow: "hidden",
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  title: {
    color: WHITE,
    fontSize: 16,
    fontWeight: "700",
  },

  subtitle: {
    color: MUTED,
    fontSize: 11,
    marginTop: 5,
  },

  weekLabel: {
    color: RED,
    fontSize: 11,
    fontWeight: "600",
    backgroundColor: "rgba(240,68,82,0.10)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },

  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    marginBottom: 12,
  },

  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  legendText: {
    color: "#BDBDBD",
    fontSize: 10,
  },

  chartContainer: {
    width: "100%",
    minHeight: 175,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 5,
    paddingBottom: 5,
  },

  emptyText: {
    color: MUTED,
    fontSize: 11,
    textAlign: "center",
    marginTop: 10,
  },
});
