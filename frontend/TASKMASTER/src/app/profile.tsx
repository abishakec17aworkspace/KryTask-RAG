
import React, { useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  StatusBar,
  Modal,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import {
  ArrowLeft,
  UserRound,
  Mail,
  Edit3,
  Check,
  X,
  ChevronRight,
  Settings,
  Bell,
  ShieldCheck,
  HelpCircle,
  LogOut,
  CheckCircle2,
  Clock3,
  Target,
  CalendarDays,
} from "lucide-react-native";

const C = {
  background: "#09090B",
  surface: "#151518",
  surface2: "#202024",
  red: "#F04452",
  white: "#FFFFFF",
  muted: "#A1A1AA",
  border: "rgba(255,255,255,0.08)",
  green: "#38C98A",
};

export default function ProfileScreen() {
  const router = useRouter();

  const [name, setName] = useState("Kry-Task User");
  const [email, setEmail] = useState("user@example.com");

  const [editModalVisible, setEditModalVisible] =
    useState(false);

  const [editingName, setEditingName] = useState(name);
  const [editingEmail, setEditingEmail] = useState(email);

  const openEditModal = () => {
    setEditingName(name);
    setEditingEmail(email);
    setEditModalVisible(true);
  };

  const saveProfile = () => {
    if (!editingName.trim() || !editingEmail.trim()) {
      Alert.alert("Missing information", "Please enter your name and email.");
      return;
    }

    setName(editingName.trim());
    setEmail(editingEmail.trim());
    setEditModalVisible(false);

    Alert.alert("Profile updated", "Your changes have been saved on this screen.");
  };

  const handleLogout = () => {
    Alert.alert(
      "Sign out",
      "Connect this action to your AuthContext logout function to sign out of Kry-Task.",
      [{ text: "OK" }]
    );
  };

  const SettingRow = ({
    icon,
    title,
    subtitle,
    onPress,
    danger = false,
  }: {
    icon: React.ReactNode;
    title: string;
    subtitle: string;
    onPress: () => void;
    danger?: boolean;
  }) => (
    <Pressable
      onPress={onPress}
      style={styles.settingRow}
    >
      <View
        style={[
          styles.settingIcon,
          danger && styles.dangerIcon,
        ]}
      >
        {icon}
      </View>

      <View style={styles.settingTextContainer}>
        <Text
          style={[
            styles.settingTitle,
            danger && { color: C.red },
          ]}
        >
          {title}
        </Text>

        <Text style={styles.settingSubtitle}>
          {subtitle}
        </Text>
      </View>

      <ChevronRight size={18} color={C.muted} />
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle="light-content"
        // backgroundColor={C.background}
      />

      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <ArrowLeft size={22} color={C.white} />
          </Pressable>

          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>My Profile</Text>
            <Text style={styles.headerSubtitle}>
              Manage your account
            </Text>
          </View>

          <Pressable
            onPress={openEditModal}
            style={styles.editHeaderButton}
          >
            <Edit3 size={17} color={C.red} />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Profile Card */}
          <View style={styles.profileCard}>
            <View style={styles.avatarContainer}>
              <View style={styles.avatar}>
                <UserRound size={38} color={C.white} />
              </View>

              <View style={styles.onlineDot} />
            </View>

            <Text style={styles.profileName}>{name}</Text>
            <Text style={styles.profileEmail}>{email}</Text>

            <View style={styles.accountBadge}>
              <ShieldCheck size={13} color={C.green} />
              <Text style={styles.accountBadgeText}>
                Kry-Task Account
              </Text>
            </View>

            <Pressable
              onPress={openEditModal}
              style={styles.editProfileButton}
            >
              <Edit3 size={15} color={C.white} />
              <Text style={styles.editProfileText}>
                Edit Profile
              </Text>
            </Pressable>
          </View>

          {/* Activity */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              YOUR ACTIVITY
            </Text>
            <Text style={styles.sectionCaption}>
              Overview
            </Text>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <View style={styles.statIcon}>
                <Target size={19} color={C.red} />
              </View>

              <Text style={styles.statValue}>24</Text>
              <Text style={styles.statLabel}>Total Tasks</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statIcon}>
                <CheckCircle2 size={19} color={C.green} />
              </View>

              <Text style={styles.statValue}>12</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statIcon}>
                <Clock3 size={19} color="#F5B942" />
              </View>

              <Text style={styles.statValue}>8</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statIcon}>
                <CalendarDays size={19} color="#8B7CFF" />
              </View>

              <Text style={styles.statValue}>6</Text>
              <Text style={styles.statLabel}>Active Days</Text>
            </View>
          </View>

          {/* Account Settings */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              ACCOUNT & PREFERENCES
            </Text>
          </View>

          <View style={styles.settingsCard}>
            <SettingRow
              icon={<UserRound size={19} color={C.white} />}
              title="Personal Information"
              subtitle="Manage your name and email"
              onPress={openEditModal}
            />

            <View style={styles.rowDivider} />

            <SettingRow
              icon={<Bell size={19} color={C.white} />}
              title="Notifications"
              subtitle="View your task notifications"
              onPress={() => router.push("/notifications")}
            />

            <View style={styles.rowDivider} />

            <SettingRow
              icon={<Settings size={19} color={C.white} />}
              title="App Settings"
              subtitle="Manage your preferences"
              onPress={() =>
                Alert.alert("App Settings", "Settings options will be added here.")
              }
            />

            <View style={styles.rowDivider} />

            <SettingRow
              icon={<ShieldCheck size={19} color={C.white} />}
              title="Privacy & Security"
              subtitle="Manage account security"
              onPress={() =>
                Alert.alert("Privacy & Security", "Security settings will be added here.")
              }
            />

            <View style={styles.rowDivider} />

            <SettingRow
              icon={<HelpCircle size={19} color={C.white} />}
              title="Help & Support"
              subtitle="Get help with Kry-Task"
              onPress={() =>
                Alert.alert("Help & Support", "Support options will be added here.")
              }
            />
          </View>

          {/* Logout */}
          <Pressable
            onPress={handleLogout}
            style={styles.logoutButton}
          >
            <LogOut size={18} color={C.red} />
            <Text style={styles.logoutText}>
              Sign Out
            </Text>
          </Pressable>

          <Text style={styles.versionText}>
            KRY-TASK · VERSION 1.0.0
          </Text>
        </ScrollView>
      </View>

      {/* Edit Profile Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Edit Profile
              </Text>

              <Pressable
                onPress={() => setEditModalVisible(false)}
                style={styles.closeButton}
              >
                <X size={20} color={C.white} />
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>FULL NAME</Text>

            <View style={styles.inputContainer}>
              <UserRound size={18} color={C.muted} />

              <TextInput
                value={editingName}
                onChangeText={setEditingName}
                placeholder="Enter your name"
                placeholderTextColor={C.muted}
                style={styles.input}
              />
            </View>

            <Text style={styles.inputLabel}>EMAIL ADDRESS</Text>

            <View style={styles.inputContainer}>
              <Mail size={18} color={C.muted} />

              <TextInput
                value={editingEmail}
                onChangeText={setEditingEmail}
                placeholder="Enter your email"
                placeholderTextColor={C.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
              />
            </View>

            <Pressable
              onPress={saveProfile}
              style={styles.saveButton}
            >
              <Check size={18} color={C.white} />
              <Text style={styles.saveButtonText}>
                Save Changes
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.background,
  },

  container: {
    flex: 1,
    backgroundColor: C.background,
    paddingHorizontal: 20,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 15,
    paddingBottom: 22,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  headerTitle: {
    color: C.white,
    fontSize: 21,
    fontWeight: "800",
  },

  headerSubtitle: {
    color: C.muted,
    fontSize: 12,
    marginTop: 4,
  },

  editHeaderButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(240,68,82,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  scrollContent: {
    paddingBottom: 35,
  },

  profileCard: {
    alignItems: "center",
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 22,
    padding: 23,
  },

  avatarContainer: {
    position: "relative",
    marginBottom: 13,
  },

  avatar: {
    width: 85,
    height: 85,
    borderRadius: 28,
    backgroundColor: "#302126",
    borderWidth: 2,
    borderColor: "rgba(240,68,82,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },

  onlineDot: {
    position: "absolute",
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: C.green,
    borderWidth: 3,
    borderColor: C.surface,
    right: -2,
    bottom: 3,
  },

  profileName: {
    color: C.white,
    fontSize: 19,
    fontWeight: "800",
  },

  profileEmail: {
    color: C.muted,
    fontSize: 12,
    marginTop: 6,
  },

  accountBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "rgba(56,201,138,0.10)",
  },

  accountBadgeText: {
    color: C.green,
    fontSize: 10,
    fontWeight: "700",
  },

  editProfileButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    backgroundColor: C.red,
    borderRadius: 12,
    paddingVertical: 13,
    marginTop: 21,
  },

  editProfileText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "700",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 26,
    marginBottom: 13,
  },

  sectionTitle: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.3,
  },

  sectionCaption: {
    color: C.red,
    fontSize: 11,
    fontWeight: "600",
  },

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 11,
  },

  statCard: {
    width: "48.5%",
    aspectRatio: 1.45,
    backgroundColor: C.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 13,
    justifyContent: "space-between",
  },

  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: C.surface2,
    alignItems: "center",
    justifyContent: "center",
  },

  statValue: {
    color: C.white,
    fontSize: 23,
    fontWeight: "800",
  },

  statLabel: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "600",
  },

  settingsCard: {
    backgroundColor: C.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
  },

  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
  },

  settingIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: C.surface2,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  dangerIcon: {
    backgroundColor: "rgba(240,68,82,0.12)",
  },

  settingTextContainer: {
    flex: 1,
  },

  settingTitle: {
    color: C.white,
    fontSize: 12,
    fontWeight: "700",
  },

  settingSubtitle: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },

  rowDivider: {
    height: 1,
    backgroundColor: C.border,
  },

  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    backgroundColor: "rgba(240,68,82,0.10)",
    borderWidth: 1,
    borderColor: "rgba(240,68,82,0.20)",
    borderRadius: 13,
    paddingVertical: 14,
    marginTop: 23,
  },

  logoutText: {
    color: C.red,
    fontSize: 13,
    fontWeight: "800",
  },

  versionText: {
    color: "#55555C",
    fontSize: 9,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 1.5,
    marginTop: 23,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    justifyContent: "center",
    paddingHorizontal: 22,
  },

  modalCard: {
    backgroundColor: C.surface,
    borderRadius: 21,
    padding: 21,
    borderWidth: 1,
    borderColor: C.border,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },

  modalTitle: {
    color: C.white,
    fontSize: 19,
    fontWeight: "800",
  },

  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: C.surface2,
    alignItems: "center",
    justifyContent: "center",
  },

  inputLabel: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 9,
    marginTop: 13,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
  },

  input: {
    flex: 1,
    color: C.white,
    fontSize: 13,
    paddingVertical: 14,
  },

  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.red,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 25,
  },

  saveButtonText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
  },
});
