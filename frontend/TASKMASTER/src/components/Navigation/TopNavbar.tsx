
import React, { useCallback, useState } from "react";

import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Image,
} from "react-native";

import {
  useRouter,
  usePathname,
  useFocusEffect,
} from "expo-router";

import * as SecureStore from "expo-secure-store";

import { useAuth } from "@/context/AuthContext";

import {
  LayoutDashboard,
  ListChecks,
  Sparkles,
  CirclePlus,
  Bell,
  CircleUserRound,
} from "lucide-react-native";

const C = {
  background: "#101010",
  red: "#F04452",
  white: "#FFFFFF",
  muted: "#A1A1AA",
};

const PROFILE_IMAGE_PREFIX = "kry_profile_image_";

export default function TopNavbar() {
  const router = useRouter();
  const pathname = usePathname();

  const { userId } = useAuth();

  const [profileImage, setProfileImage] = useState<string | null>(
    null
  );

  // =====================================================
  // LOAD PROFILE IMAGE
  // =====================================================

  const loadProfileImage = useCallback(async () => {
    if (!userId) {
      setProfileImage(null);
      return;
    }

    try {
      const image = await SecureStore.getItemAsync(
        `${PROFILE_IMAGE_PREFIX}${userId}`
      );

      setProfileImage(image || null);
    } catch (error) {
      console.error("NAVBAR PROFILE IMAGE ERROR:", error);
      setProfileImage(null);
    }
  }, [userId]);

  // Reload whenever this screen receives focus.
  // This also updates the image after returning from Profile.

  useFocusEffect(
    useCallback(() => {
      loadProfileImage();
    }, [loadProfileImage])
  );

  // =====================================================
  // ACTIVE TAB
  // =====================================================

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

  // =====================================================
  // UI
  // =====================================================

  return (
    <View style={styles.container}>
      {/* BRAND AND ACTION ICONS */}

      <View style={styles.topRow}>
        <View style={styles.brandContainer}>
          <Text style={styles.brand}>
            Kry-Task
            <Text style={styles.brandDot}>
              {" "} .RAG Assisted
            </Text>
          </Text>

          <Text style={styles.tagline}>
            PRODUCTIVITY WORKSPACE
          </Text>
        </View>

        <View style={styles.actionsContainer}>
          {/* ADD TASK */}

          <Pressable
            style={styles.iconButton}
            onPress={() => router.push("/add-task")}
          >
            <CirclePlus
              size={22}
              color={C.red}
            />
          </Pressable>

          {/* NOTIFICATIONS */}

          <Pressable
            style={styles.iconButton}
            onPress={() => router.push("/notifications")}
          >
            <Bell
              size={21}
              color={C.white}
            />
          </Pressable>

          {/* PROFILE IMAGE */}

          <Pressable
            style={styles.profileButton}
            onPress={() => router.push("/profile")}
          >
            {profileImage ? (
              <Image
                source={{ uri: profileImage }}
                style={styles.profileImage}
              />
            ) : (
              <View style={styles.profileFallback}>
                <CircleUserRound
                  size={22}
                  color={C.white}
                />
              </View>
            )}
          </Pressable>
        </View>
      </View>

      {/* NAVIGATION */}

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
                color={isActive ? C.red : C.muted}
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

// =====================================================
// STYLES
// =====================================================

const styles = StyleSheet.create({
  container: {
    backgroundColor: C.background,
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
    color: C.white,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 0.2,
  },

  brandDot: {
    color: C.red,
    fontSize: 10,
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
    alignItems: "center",
    justifyContent: "center",
  },

  // PROFILE BUTTON

  profileButton: {
    width: 36,
    height: 36,
    borderRadius: 13,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(240,68,82,0.65)",
    backgroundColor: "#302126",
    alignItems: "center",
    justifyContent: "center",
  },

  profileImage: {
    width: "100%",
    height: "100%",
    borderRadius: 11,
  },

  profileFallback: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },

  // NAVIGATION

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
    color: C.muted,
    fontSize: 11,
    fontWeight: "600",
  },

  activeNavText: {
    color: C.white,
    fontWeight: "800",
  },

  activeUnderline: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: C.red,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
});
