
import React, { useCallback, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ImageBackground,
  StatusBar,
  ActivityIndicator,
} from "react-native";

import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  Plus,
  Target,
  CheckCircle2,
  Clock3,
  Flag,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ListTodo,
} from "lucide-react-native";

import TaskStatsBar from "@/components/Dashboard/TaskStatsBar";
import CalendarSection from "@/components/Dashboard/CalendarSection";
import WeeklyActivityChart from "@/components/Dashboard/WeeklyActivityChart";

import {
  DashboardTask,
  getDashboardTasks,
  getIndiaDateString,
} from "@/services/dashboardTaskService";

// ============================================
// COLORS
// ============================================

const C = {
  black: "#09090B",
  surface: "#151518",
  surface2: "#202024",
  red: "#F04452",
  white: "#FFFFFF",
  muted: "#A1A1AA",
  border: "rgba(255,255,255,0.08)",
  green: "#38C98A",
};

// ============================================
// MAIN DASHBOARD
// ============================================

export default function Dashboard() {
  const router = useRouter();

  const [tasks, setTasks] = useState<DashboardTask[]>([]);
  const [loading, setLoading] = useState(true);

  // Dropdown states
  const [calendarExpanded, setCalendarExpanded] = useState(false);
  const [performanceExpanded, setPerformanceExpanded] = useState(false);

  // ==========================================
  // LOAD TASKS
  // ==========================================

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);

      const result = await getDashboardTasks();

      setTasks(result);
    } catch (error) {
      console.log("Dashboard loading error:", error);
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
  // TODAY'S TASKS
  // ==========================================

  const today = getIndiaDateString();

  const todayTasks = tasks.filter(
    (task) => task.task_date === today
  );

  const todayCompleted = todayTasks.filter(
    (task) =>
      task.status?.toLowerCase() === "completed"
  ).length;

  const todayPending = todayTasks.filter(
    (task) =>
      !["completed", "failed"].includes(
        task.status?.toLowerCase() || ""
      )
  ).length;

  const todayFailed = todayTasks.filter(
    (task) =>
      task.status?.toLowerCase() === "failed"
  ).length;

  const todayPriority = todayTasks.filter(
    (task) =>
      ["high", "urgent"].includes(
        task.priority?.toLowerCase() || ""
      )
  ).length;

  const todayTotal = todayTasks.length;

  // ==========================================
  // ENTIRE DATABASE STATISTICS
  // ==========================================

  const completed = tasks.filter(
    (task) =>
      task.status?.toLowerCase() === "completed"
  ).length;

  const pending = tasks.filter(
    (task) =>
      !["completed", "failed"].includes(
        task.status?.toLowerCase() || ""
      )
  ).length;

  const failed = tasks.filter(
    (task) =>
      task.status?.toLowerCase() === "failed"
  ).length;

  const priority = tasks.filter(
    (task) =>
      ["high", "urgent"].includes(
        task.priority?.toLowerCase() || ""
      )
  ).length;

  const total = tasks.length;

  // ==========================================
  // TODAY'S PROGRESS
  // ==========================================

  const progress = todayTotal
    ? Math.round((todayCompleted / todayTotal) * 100)
    : 0;

  // ==========================================
  // DATE LABEL
  // ==========================================

  const dateLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  });

  // ==========================================
  // REUSABLE STAT CARD
  // ==========================================

  const StatCard = ({
    title,
    value,
    icon,
  }: {
    title: string;
    value: number;
    icon: React.ReactNode;
  }) => (
    <View style={styles.statCard}>
      <View style={styles.statTop}>
        {icon}

        <Text style={styles.statValue}>
          {value}
        </Text>
      </View>

      <Text style={styles.statTitle}>
        {title}
      </Text>
    </View>
  );

  // ==========================================
  // REUSABLE DROPDOWN HEADER
  // ==========================================

  const DropdownHeader = ({
    title,
    subtitle,
    icon,
    expanded,
    onPress,
  }: {
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    expanded: boolean;
    onPress: () => void;
  }) => (
    <Pressable
      style={styles.dropdownHeader}
      onPress={onPress}
    >
      <View style={styles.dropdownIcon}>
        {icon}
      </View>

      <View style={styles.dropdownText}>
        <Text style={styles.dropdownTitle}>
          {title}
        </Text>

        <Text style={styles.dropdownSubtitle}>
          {subtitle}
        </Text>
      </View>

      <View style={styles.dropdownArrow}>
        {expanded ? (
          <ChevronUp size={19} color={C.red} />
        ) : (
          <ChevronDown size={19} color={C.muted} />
        )}
      </View>
    </Pressable>
  );

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <ImageBackground
      source={require("../../../assets/images/Viol.jpg")}
      style={styles.background}
      resizeMode="cover"
    >
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="light-content"
      />

      <View style={styles.overlay}>
        <SafeAreaView style={styles.safeArea}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >

            {/* ==================================
                HEADER
            ================================== */}

            <View style={styles.topHeader}>
              <View>
                <Text style={styles.brand}>
                  KRY-TASK
                </Text>

                <Text style={styles.welcome}>
                  Your Workspace
                </Text>

                <Text style={styles.date}>
                  {dateLabel}
                </Text>
              </View>

              <Pressable
                onPress={() => router.push("/add-task")}
                style={styles.addButton}
              >
                <Plus size={23} color={C.white} />
              </Pressable>
            </View>

            {/* ==================================
                DAILY FOCUS
            ================================== */}

            <View style={styles.hero}>
              <View style={styles.heroGlow} />

              <View style={styles.heroHeader}>
                <View style={styles.heroLabel}>
                  <Sparkles size={14} color={C.white} />

                  <Text style={styles.heroLabelText}>
                    YOUR DAILY FOCUS
                  </Text>
                </View>

                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />

                  <Text style={styles.liveText}>
                    TODAY
                  </Text>
                </View>
              </View>

              <View style={styles.heroMain}>
                <View style={styles.heroText}>
                  <Text style={styles.heroHeading}>
                    Make today{"\n"}
                    count.
                  </Text>

                  <Text style={styles.heroDescription}>
                    Stay focused on what matters most.
                  </Text>
                </View>

                <View style={styles.progressCircle}>
                  <Text style={styles.progressPercent}>
                    {progress}%
                  </Text>

                  <Text style={styles.progressSmall}>
                    COMPLETE
                  </Text>
                </View>
              </View>

              <View style={styles.heroTrack}>
                <View
                  style={[
                    styles.heroTrackFill,
                    { width: `${progress}%` },
                  ]}
                />
              </View>

              <View style={styles.heroFooter}>
                <View>
                  <Text style={styles.heroFooterNumber}>
                    {todayCompleted} / {todayTotal}
                  </Text>

                  <Text style={styles.heroFooterLabel}>
                    Tasks completed today
                  </Text>
                </View>

                <View style={styles.heroActions}>
                  <Pressable
                    style={styles.heroAction}
                    onPress={() => router.push("/today-tasks")}
                  >
                    <ListTodo size={14} color={C.white} />

                    <Text style={styles.heroActionText}>
                      Today
                    </Text>

                    <ArrowUpRight size={14} color={C.white} />
                  </Pressable>

                  <Pressable
                    style={styles.heroAction}
                    onPress={() => router.push("/add-task")}
                  >
                    <Plus size={15} color={C.white} />

                    <Text style={styles.heroActionText}>
                      Add Task
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>

           

            {/* ==================================
                CALENDAR DROPDOWN
                NOW DIRECTLY BELOW DAILY OVERVIEW
            ================================== */}

            <View style={styles.dropdownCard}>
              <DropdownHeader
                title="Calendar Overview"
                subtitle="View your schedule and upcoming tasks"
                icon={
                  <CalendarDays size={19} color={C.red} />
                }
                expanded={calendarExpanded}
                onPress={() =>
                  setCalendarExpanded((previous) => !previous)
                }
              />

              {calendarExpanded && (
                <View style={styles.dropdownContent}>
                  <View style={styles.dropdownDivider} />

                  <CalendarSection />
                </View>
              )}
            </View>

            {/* ==================================
                PERFORMANCE DETAILS
                NOW DIRECTLY BELOW CALENDAR
            ================================== */}

            <View style={styles.dropdownCard}>
              <DropdownHeader
                title="Performance Details"
                subtitle="Explore your complete task breakdown"
                icon={
                  <ChartNoAxesCombined size={19} color={C.red} />
                }
                expanded={performanceExpanded}
                onPress={() =>
                  setPerformanceExpanded((previous) => !previous)
                }
              />

              {performanceExpanded && (
                <View style={styles.dropdownContent}>
                  <View style={styles.dropdownDivider} />

                  {loading ? (
                    <ActivityIndicator
                      color={C.red}
                      style={{ padding: 20 }}
                    />
                  ) : (
                    <TaskStatsBar
                      total={total}
                      priority={priority}
                      finished={completed}
                      pending={pending}
                      failed={failed}
                    />
                  )}
                </View>
              )}
            </View>

             {/* ==================================
                TODAY'S TASK ANALYSIS
            ================================== */}

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  Today's Task Analysis
                </Text>

                <Text style={styles.sectionSubtitle}>
                  A breakdown of your tasks for today
                </Text>
              </View>

              <Target size={20} color={C.red} />
            </View>

            <View style={styles.glancePanel}>
              {loading ? (
                <ActivityIndicator
                  color={C.red}
                  style={{ padding: 20 }}
                />
              ) : (
                <>
                  <View style={styles.statsGrid}>
                    <StatCard
                      title="Today's Tasks"
                      value={todayTotal}
                      icon={
                        <Target size={18} color={C.red} />
                      }
                    />

                    <StatCard
                      title="Completed"
                      value={todayCompleted}
                      icon={
                        <CheckCircle2 size={18} color={C.green} />
                      }
                    />

                    <StatCard
                      title="Pending"
                      value={todayPending}
                      icon={
                        <Clock3 size={18} color="#F5B942" />
                      }
                    />

                    <StatCard
                      title="Priority"
                      value={todayPriority}
                      icon={
                        <Flag size={18} color={C.red} />
                      }
                    />
                  </View>

                  <View style={styles.glanceFooter}>
                    <Text style={styles.glanceFooterText}>
                      {todayFailed} failed tasks today
                    </Text>

                    <Text style={styles.glanceFooterLabel}>
                      TODAY
                    </Text>
                  </View>
                </>
              )}
            </View>

            {/* ==================================
                ACTIVITY OVERVIEW
                NOW AFTER CALENDAR AND PERFORMANCE
            ================================== */}

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  Activity Overview
                </Text>

                <Text style={styles.sectionSubtitle}>
                  Your weekly productivity
                </Text>
              </View>

              <ChartNoAxesCombined
                size={20}
                color={C.red}
              />
            </View>

            <View style={styles.componentCard}>
              <WeeklyActivityChart />
            </View>

            {/* ==================================
                FOOTER
            ================================== */}

            <View style={styles.footer}>
              <Text style={styles.footerBrand}>
                KRY-TASK
              </Text>

              <Text style={styles.footerText}>
                ORGANIZE YOUR DAY. OWN YOUR PROGRESS.
              </Text>
            </View>

          </ScrollView>
        </SafeAreaView>
      </View>
    </ImageBackground>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: C.black,
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(5,5,7,0.89)",
  },

  safeArea: {
    flex: 1,
  },

  content: {
    paddingHorizontal: 17,
    paddingTop: 10,
    paddingBottom: 30,
  },

  // HEADER

  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },

  brand: {
    color: C.red,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 3,
    marginBottom: 5,
  },

  welcome: {
    color: C.white,
    fontSize: 25,
    fontWeight: "900",
  },

  date: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5,
  },

  addButton: {
    height: 43,
    width: 43,
    borderRadius: 14,
    backgroundColor: C.red,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: C.red,
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },

  // DAILY FOCUS

  hero: {
    backgroundColor: C.red,
    borderRadius: 22,
    padding: 17,
    marginBottom: 23,
    overflow: "hidden",
    elevation: 6,
    shadowColor: C.red,
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },

  heroGlow: {
    position: "absolute",
    width: 170,
    height: 170,
    borderRadius: 100,
    backgroundColor: "rgba(255,255,255,0.08)",
    right: -70,
    top: -85,
  },

  heroHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  heroLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  heroLabelText: {
    color: C.white,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
  },

  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.16)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
  },

  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 5,
    backgroundColor: C.white,
  },

  liveText: {
    color: C.white,
    fontSize: 8,
    fontWeight: "900",
  },

  heroMain: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 19,
    marginBottom: 17,
  },

  heroText: {
    flex: 1,
  },

  heroHeading: {
    color: C.white,
    fontSize: 27,
    lineHeight: 32,
    fontWeight: "900",
  },

  heroDescription: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 10,
    marginTop: 7,
  },

  progressCircle: {
    height: 88,
    width: 88,
    borderRadius: 50,
    borderWidth: 6,
    borderColor: "rgba(255,255,255,0.4)",
    backgroundColor: "rgba(0,0,0,0.13)",
    justifyContent: "center",
    alignItems: "center",
  },

  progressPercent: {
    color: C.white,
    fontSize: 22,
    fontWeight: "900",
  },

  progressSmall: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 1,
  },

  heroTrack: {
    height: 5,
    backgroundColor: "rgba(0,0,0,0.2)",
    borderRadius: 10,
    overflow: "hidden",
  },

  heroTrackFill: {
    height: "100%",
    backgroundColor: C.white,
    borderRadius: 10,
  },

  heroFooter: {
    marginTop: 13,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },

  heroFooterNumber: {
    color: C.white,
    fontSize: 14,
    fontWeight: "900",
  },

  heroFooterLabel: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 9,
    marginTop: 3,
  },

  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  heroAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: "rgba(0,0,0,0.2)",
  },

  heroActionText: {
    color: C.white,
    fontSize: 9,
    fontWeight: "800",
  },

  // SECTION HEADERS

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 11,
    marginTop: 3,
  },

  sectionTitle: {
    color: C.white,
    fontSize: 17,
    fontWeight: "900",
  },

  sectionSubtitle: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },

  // TODAY'S TASK ANALYSIS

  glancePanel: {
    backgroundColor: "#111114",
    borderRadius: 22,
    padding: 15,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.25)",
    shadowColor: "#F04452",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 5,
  },

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  statCard: {
    width: "48%",
    height: 105,
    backgroundColor: "#0A0708",
    borderRadius: 17,
    paddingHorizontal: 15,
    paddingVertical: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.16)",
    justifyContent: "space-between",
  },

  statTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  statValue: {
    color: C.white,
    fontSize: 29,
    fontWeight: "900",
    letterSpacing: -1,
  },

  statTitle: {
    color: "#C2AEB0",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },

  glanceFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.09)",
    paddingTop: 12,
    marginTop: 3,
  },

  glanceFooterText: {
    color: "#A99B9D",
    fontSize: 10,
    fontWeight: "700",
  },

  glanceFooterLabel: {
    color: C.red,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
  },

  // ACTIVITY CONTAINER

  componentCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 9,
    marginBottom: 18,
    overflow: "hidden",
  },

  // DROPDOWN CARDS

  dropdownCard: {
    backgroundColor: C.surface,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 11,
    overflow: "hidden",
  },

  dropdownHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 13,
    minHeight: 67,
  },

  dropdownIcon: {
    height: 37,
    width: 37,
    borderRadius: 11,
    backgroundColor: "rgba(240,68,82,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  dropdownText: {
    flex: 1,
  },

  dropdownTitle: {
    color: C.white,
    fontSize: 12,
    fontWeight: "900",
  },

  dropdownSubtitle: {
    color: C.muted,
    fontSize: 9,
    marginTop: 4,
  },

  dropdownArrow: {
    height: 30,
    width: 30,
    borderRadius: 9,
    backgroundColor: C.surface2,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },

  dropdownContent: {
    paddingHorizontal: 11,
    paddingBottom: 12,
  },

  dropdownDivider: {
    height: 1,
    backgroundColor: C.border,
    marginBottom: 12,
  },

  // FOOTER

  footer: {
    alignItems: "center",
    marginTop: 12,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },

  footerBrand: {
    color: C.red,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 3,
  },

  footerText: {
    color: "#77777F",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 6,
  },
});
