import React, { useEffect, useState } from "react";

import {
  Tabs,
} from "expo-router";

import {
  StyleSheet,
  Keyboard,
  Platform,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import TopNavbar from "../../components/Navigation/TopNavbar";
import FloatingAISuggestions from "@/components/FloatingAISuggestions";
import { useAuth } from "@/context/AuthContext";

export default function TabLayout() {
  const { userId, status } = useAuth();

  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // ------------------------------------------
  // KEYBOARD VISIBILITY
  // ------------------------------------------

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios"
        ? "keyboardWillShow"
        : "keyboardDidShow";

    const hideEvent =
      Platform.OS === "ios"
        ? "keyboardWillHide"
        : "keyboardDidHide";

    const showSubscription = Keyboard.addListener(
      showEvent,
      () => {
        setKeyboardVisible(true);
      }
    );

    const hideSubscription = Keyboard.addListener(
      hideEvent,
      () => {
        setKeyboardVisible(false);
      }
    );

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  // ------------------------------------------
  // UI
  // ------------------------------------------

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
      {/* TOP NAVBAR */}

      {!keyboardVisible && <TopNavbar />}

      {/* TAB NAVIGATION */}

      <Tabs
        // initialRouteName="tasks"
        screenOptions={{
          headerShown: false,

          tabBarStyle: {
            display: "none",
          },
        }}
      >
        <Tabs.Screen
          name="ai-generation"
        />

        <Tabs.Screen
          name="tasks"
        />

        <Tabs.Screen
          name="index"
        />
      </Tabs>

      {/* FLOATING AI SUGGESTIONS */}

      {!keyboardVisible &&
        status === "authenticated" &&
        userId && (
          <FloatingAISuggestions
            userId={userId}
          />
        )}
    </SafeAreaView>
  );
}

// ------------------------------------------
// STYLES
// ------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#080808",
  },
});