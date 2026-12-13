
import React, { useCallback, useMemo, useState } from "react";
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

const RED = "#F04452";
const WHITE = "#FFFFFF";

type WeeklyPoint = {
  value: number;
  label: string;
};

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

export default function WeeklyActivityChart() {
  const { width } = useWindowDimensions();

  const [tasks, setTasks] = useState<DashboardTask[]>([]);
  const [loading, setLoading] = useState(true);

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

  const weekDates = useMemo(() => getWeekDates(), [tasks]);

  const completedData: WeeklyPoint[] = useMemo(() => {
    return weekDates.map((day) => ({
      label: day.label,
      value: tasks.filter(
        (task) =>
          task.task_date === day.dateString &&
          task.status?.toLowerCase() === "completed"
      ).length,
    }));
  }, [tasks, weekDates]);

  const pendingData = useMemo(() => {
    return weekDates.map((day) => ({
      value: tasks.filter(
        (task) =>
          task.task_date === day.dateString &&
          task.status?.toLowerCase() === "pending"
      ).length,
    }));
  }, [tasks, weekDates]);

  const maxValue = Math.max(
    4,
    ...completedData.map((item) => item.value),
    ...pendingData.map((item) => item.value)
  );

  const chartWidth = Math.max(240, width - 30 - 28 - 25);
  const spacing = (chartWidth - 30) / 6;

  return (
    <View style={styles.card}>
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

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={styles.completedDot} />

          <Text style={styles.legendText}>
            Completed
          </Text>
        </View>

        <View style={styles.legendItem}>
          <View style={styles.pendingDot} />

          <Text style={styles.legendText}>
            Pending
          </Text>
        </View>
      </View>

      <View style={styles.chartContainer}>
        <LineChart
          data={completedData}
          data2={pendingData}
          parentWidth={chartWidth}
          width={chartWidth}
          height={120}
          maxValue={maxValue}
          noOfSections={4}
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
            color: "#A1A1AA",
            fontSize: 9,
          }}
          xAxisLabelTextStyle={{
            color: "#BDBDBD",
            fontSize: 10,
          }}
          xAxisColor="#454545"
          yAxisColor="transparent"
          rulesColor="#333333"
          yAxisLabelWidth={20}
          rulesType="solid"
          hideDataPoints={false}
          curved
          isAnimated
          animationDuration={800}
        />
      </View>

      {!loading && tasks.length === 0 && (
        <Text style={styles.emptyText}>
          Create tasks to see your weekly activity.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    padding: 14,
    borderRadius: 18,
    backgroundColor: "#171719",
    borderWidth: 1,
    borderColor: "#353539",
    overflow: "hidden",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  title: {
    fontSize: 15,
    fontWeight: "bold",
    color: WHITE,
  },

  subtitle: {
    fontSize: 10,
    color: "#999999",
    marginTop: 4,
  },

  weekLabel: {
    fontSize: 10,
    color: "#FF7A83",
    backgroundColor: "#321C1F",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#633037",
  },

  legend: {
    flexDirection: "row",
    gap: 16,
    marginTop: 14,
    marginBottom: 8,
  },

  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  completedDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: WHITE,
  },

  pendingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: RED,
  },

  legendText: {
    fontSize: 10,
    color: "#D0D0D0",
  },

  chartContainer: {
    width: "100%",
    alignItems: "center",
    marginTop: 2,
  },

  emptyText: {
    color: "#999999",
    fontSize: 10,
    textAlign: "center",
    marginTop: 10,
  },
});
