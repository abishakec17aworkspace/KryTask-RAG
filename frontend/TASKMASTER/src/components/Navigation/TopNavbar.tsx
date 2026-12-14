
import React from "react";

import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from "react-native";

import { useRouter, usePathname } from "expo-router";

import {
  LayoutDashboard,
  ListChecks,
  Sparkles,
  CirclePlus,
  Bell,
  CircleUserRound,
} from "lucide-react-native";

export default function TopNavbar() {
  const router = useRouter();
  const pathname = usePathname();

  const activeTab = pathname.endsWith("/tasks")
    ? "tasks"
    : pathname.endsWith("/ai-generation")
    ? "ai"
    : "dashboard";

  const navigationItems = [
    {
      id: "ai",
      title: "AI Assistant",
      icon: Sparkles,
      route: "/(tabs)/ai-generation",
    },
    {
      id: "tasks",
      title: "All Tasks",
      icon: ListChecks,
      route: "/(tabs)/tasks",
    },
    {
      id: "dashboard",
      title: "Dashboard",
      icon: LayoutDashboard,
      route: "/(tabs)",
    },
  ];

  return (
    <View style={styles.container}>
      {/* Brand and Action Icons */}
      <View style={styles.topRow}>
        <View style={styles.brandContainer}>
          <Text style={styles.brand}>
            Kry-Task<Text style={styles.brandDot}> .RAG Assited</Text>
          </Text>

          <Text style={styles.tagline}>
            PRODUCTIVITY WORKSPACE
          </Text>
        </View>

        <View style={styles.actionsContainer}>
          <Pressable
            style={styles.iconButton}
            onPress={() => router.push("/add-task")}
          >
            <CirclePlus size={22} color="#F04452" />
          </Pressable>

          <Pressable
            style={styles.iconButton}
            onPress={() => router.push("/notifications")}
          >
            <Bell size={21} color="#FFFFFF" />
          </Pressable>

          <Pressable
            style={styles.iconButton}
            onPress={() => router.push("/profile")}
          >
            <CircleUserRound size={23} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Normal Tap Navigation */}
      <View style={styles.navigationContainer}>
        {navigationItems.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;

          return (
            <Pressable
              key={item.id}
              onPress={() => router.navigate(item.route as any)}
              style={styles.navItem}
            >
              <Icon
                size={17}
                color={isActive ? "#F04452" : "#A1A1AA"}
              />

              <Text
                style={[
                  styles.navText,
                  isActive && styles.activeNavText,
                ]}
              >
                {item.title}
              </Text>

              {isActive && (
                <View style={styles.activeUnderline} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#101010",
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 0,
    borderBottomWidth: 1,
    borderBottomColor: "#292929",
  },

  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  brandContainer: {
    flex: 1,
  },

  brand: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 0.2,
  },

  brandDot: {
    color: "#F04452",
    fontSize:10,
  },

  tagline: {
    color: "#888888",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginTop: 3,
  },

  actionsContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },

  iconButton: {
    padding: 5,
  },

  navigationContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },

  navItem: {
    flex: 1,
    minHeight: 43,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 4,
    position: "relative",
  },

  navText: {
    color: "#A1A1AA",
    fontSize: 11,
    fontWeight: "600",
  },

  activeNavText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },

  activeUnderline: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: "#F04452",
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
});
