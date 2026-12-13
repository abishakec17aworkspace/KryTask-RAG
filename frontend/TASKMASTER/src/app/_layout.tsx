
import React, { useEffect, useState } from "react";

import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  Pressable,
} from "react-native";

import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/context/AuthContext";
import QueryProvider from "@/providers/QueryProvider";

import { initializeDatabase } from "@/database/localDatabase";

import FloatingAISuggestions from "../components/FloatingAISuggestions";

export default function RootLayout() {
  const [databaseReady, setDatabaseReady] = useState(false);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const setupDatabase = async () => {
    try {
      setRetrying(true);
      setDatabaseError(null);

      await initializeDatabase();

      setDatabaseReady(true);

      console.log("Kry-Task SQLite database initialized successfully");
    } catch (error) {
      console.error("SQLite initialization failed:", error);

      setDatabaseError(
        "Offline storage is currently unavailable. Online features may still work."
      );
    } finally {
      setRetrying(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        await initializeDatabase();

        if (mounted) {
          setDatabaseReady(true);
          setDatabaseError(null);
          console.log("Kry-Task SQLite database initialized successfully");
        }
      } catch (error) {
        console.error("SQLite initialization failed:", error);

        if (mounted) {
          setDatabaseReady(false);
          setDatabaseError(
            "Offline storage is unavailable. Please check your app installation."
          );
        }
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <SafeAreaProvider>
      <QueryProvider>
        <AuthProvider>
          <View style={styles.container}>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: "fade",
                contentStyle: {
                  backgroundColor: "#080808",
                },
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="today-tasks" />
              <Stack.Screen name="add-task" />
            </Stack>

            <FloatingAISuggestions />

            {!databaseReady && databaseError && (
              <View style={styles.warningContainer}>
                <View style={styles.warningCard}>
                  <Text style={styles.warningTitle}>
                    Local Storage Unavailable
                  </Text>

                  <Text style={styles.warningMessage}>
                    {databaseError}
                  </Text>

                  <Pressable
                    style={styles.retryButton}
                    onPress={setupDatabase}
                    disabled={retrying}
                  >
                    {retrying ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.retryText}>
                        Retry Initialization
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            )}

            {!databaseReady && !databaseError && (
              <View style={styles.initializingBadge}>
                <ActivityIndicator size="small" color="#F04452" />
                <Text style={styles.initializingText}>
                  Preparing local storage...
                </Text>
              </View>
            )}
          </View>
        </AuthProvider>
      </QueryProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#080808",
  },

  warningContainer: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 25,
    zIndex: 100,
  },

  warningCard: {
    backgroundColor: "#211719",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.45)",
    borderRadius: 16,
    padding: 16,
  },

  warningTitle: {
    color: "#F04452",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 7,
  },

  warningMessage: {
    color: "#D4D4D8",
    fontSize: 12,
    lineHeight: 19,
  },

  retryButton: {
    backgroundColor: "#F04452",
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 14,
  },

  retryText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },

  initializingBadge: {
    position: "absolute",
    bottom: 25,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#211719",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.25)",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },

  initializingText: {
    color: "#FFFFFF",
    fontSize: 12,
    marginLeft: 9,
  },
});
