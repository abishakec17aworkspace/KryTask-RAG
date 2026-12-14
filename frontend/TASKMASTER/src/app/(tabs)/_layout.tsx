
import React from "react";

import {
  Tabs,
} from "expo-router";

import {
  StyleSheet,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import TopNavbar from "../../components/Navigation/TopNavbar";
import FloatingAISuggestions from "@/components/FloatingAISuggestions";

export default function TabLayout() {
  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
      {/* Your custom navigation bar */}
      <TopNavbar />

      {/* Tab Navigation */}
      <Tabs
        initialRouteName="tasks"
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            display: "none",
          },
          // swipeEnabled: false,
        }}
      >
        <Tabs.Screen name="ai-generation" />
        <Tabs.Screen name="tasks" />
        <Tabs.Screen name="index" />
      </Tabs>
      <FloatingAISuggestions/>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#080808",
  },
});
