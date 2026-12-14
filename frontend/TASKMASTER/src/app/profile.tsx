
import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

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
  Image,
  Switch,
  ActivityIndicator,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import * as ImagePicker from "expo-image-picker";
import * as SecureStore from "expo-secure-store";

import {
  ArrowLeft,
  UserRound,
  Mail,
  Edit3,
  Check,
  X,
  ChevronRight,
  Bell,
  ShieldCheck,
  HelpCircle,
  LogOut,
  Camera,
  Trash2,
  Smartphone,
  RefreshCw,
  Info,
  ImagePlus,
} from "lucide-react-native";

import { useAuth } from "@/context/AuthContext";

import {
  getNotificationsEnabled,
  setNotificationsEnabled,
  clearLocalNotifications,
} from "@/services/notificationService";

import { clearLocalUserData } from "@/database/localDatabase";

// =====================================================
// COLORS
// =====================================================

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

// =====================================================
// STORAGE KEYS
// =====================================================

const PROFILE_NAME_PREFIX = "kry_profile_name_";
const PROFILE_EMAIL_PREFIX = "kry_profile_email_";
const PROFILE_IMAGE_PREFIX = "kry_profile_image_";

// =====================================================
// PROFILE SCREEN
// =====================================================

export default function ProfileScreen() {
  const router = useRouter();

  const { userId, logout } = useAuth();

  // ---------------------------------------------------
  // PROFILE STATE
  // ---------------------------------------------------

  const [name, setName] = useState("Kry-Task User");
  const [email, setEmail] = useState("");

  const [profileImage, setProfileImage] = useState<string | null>(
    null
  );

  const [editingName, setEditingName] = useState("");
  const [editingEmail, setEditingEmail] = useState("");

  const [editModalVisible, setEditModalVisible] = useState(false);

  // ---------------------------------------------------
  // APP STATE
  // ---------------------------------------------------

  const [notificationsEnabled, setNotificationsEnabledState] =
    useState(true);

  const [loading, setLoading] = useState(true);
  const [notificationLoading, setNotificationLoading] =
    useState(false);

  const [resetLoading, setResetLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  // ---------------------------------------------------
  // MODALS
  // ---------------------------------------------------

  const [helpVisible, setHelpVisible] = useState(false);

  // ===================================================
  // LOAD PROFILE
  // ===================================================

  const loadProfile = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      const [
        savedName,
        savedEmail,
        savedImage,
        notificationPreference,
      ] = await Promise.all([
        SecureStore.getItemAsync(
          `${PROFILE_NAME_PREFIX}${userId}`
        ),
        SecureStore.getItemAsync(
          `${PROFILE_EMAIL_PREFIX}${userId}`
        ),
        SecureStore.getItemAsync(
          `${PROFILE_IMAGE_PREFIX}${userId}`
        ),
        getNotificationsEnabled(userId),
      ]);

      setName(savedName || "Kry-Task User");
      setEmail(savedEmail || "");
      setProfileImage(savedImage || null);

      setNotificationsEnabledState(notificationPreference);
    } catch (error) {
      console.error("PROFILE LOAD ERROR:", error);

      Alert.alert(
        "Profile Error",
        "Unable to load your saved profile settings."
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // ===================================================
  // PROFILE EDITING
  // ===================================================

  const openEditModal = () => {
    setEditingName(name);
    setEditingEmail(email);
    setEditModalVisible(true);
  };

  const saveProfile = async () => {
    if (!userId) {
      return;
    }

    const cleanName = editingName.trim();
    const cleanEmail = editingEmail.trim();

    if (!cleanName) {
      Alert.alert(
        "Missing Name",
        "Please enter your name."
      );
      return;
    }

    if (
      cleanEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      Alert.alert(
        "Invalid Email",
        "Please enter a valid email address."
      );
      return;
    }

    try {
      await Promise.all([
        SecureStore.setItemAsync(
          `${PROFILE_NAME_PREFIX}${userId}`,
          cleanName
        ),
        SecureStore.setItemAsync(
          `${PROFILE_EMAIL_PREFIX}${userId}`,
          cleanEmail
        ),
      ]);

      setName(cleanName);
      setEmail(cleanEmail);

      setEditModalVisible(false);

      Alert.alert(
        "Profile Saved",
        "Your profile preferences have been saved on this device."
      );
    } catch (error) {
      console.error("PROFILE SAVE ERROR:", error);

      Alert.alert(
        "Save Failed",
        "Unable to save your profile."
      );
    }
  };

  // ===================================================
  // PROFILE IMAGE PICKER
  // ===================================================

  const chooseProfilePicture = async () => {
    if (!userId) {
      return;
    }

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Gallery Permission",
          "Please allow Kry-Task to access your photo library."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const imageUri = result.assets[0].uri;

      await SecureStore.setItemAsync(
        `${PROFILE_IMAGE_PREFIX}${userId}`,
        imageUri
      );

      setProfileImage(imageUri);

      Alert.alert(
        "Profile Picture Updated",
        "Your profile picture has been saved."
      );
    } catch (error) {
      console.error("PROFILE IMAGE ERROR:", error);

      Alert.alert(
        "Image Error",
        "Unable to select your profile picture."
      );
    }
  };

  const removeProfilePicture = () => {
    if (!userId || !profileImage) {
      return;
    }

    Alert.alert(
      "Remove Profile Picture",
      "Are you sure you want to remove your profile picture?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await SecureStore.deleteItemAsync(
                `${PROFILE_IMAGE_PREFIX}${userId}`
              );

              setProfileImage(null);
            } catch (error) {
              Alert.alert(
                "Error",
                "Unable to remove your profile picture."
              );
            }
          },
        },
      ]
    );
  };

  // ===================================================
  // NOTIFICATION SETTING
  // ===================================================

  const handleNotificationToggle = async (value: boolean) => {
    if (!userId || notificationLoading) {
      return;
    }

    setNotificationLoading(true);

    try {
      const success = await setNotificationsEnabled(
        userId,
        value
      );

      if (!success) {
        setNotificationsEnabledState(false);

        Alert.alert(
          "Permission Required",
          "Notification permission was not granted. Please enable notifications in your device settings."
        );

        return;
      }

      setNotificationsEnabledState(value);

      Alert.alert(
        value ? "Notifications Enabled" : "Notifications Disabled",
        value
          ? "Kry-Task reminders are now enabled."
          : "Phone notifications have been turned off. Your in-app notification history is preserved."
      );
    } catch (error) {
      console.error("NOTIFICATION SETTING ERROR:", error);

      Alert.alert(
        "Setting Failed",
        "Unable to update notification preferences."
      );

      const currentValue = await getNotificationsEnabled(userId);

      setNotificationsEnabledState(currentValue);
    } finally {
      setNotificationLoading(false);
    }
  };

  // ===================================================
  // RESET LOCAL APP DATA
  // ===================================================

  const handleResetApp = () => {
    if (!userId || resetLoading) {
      return;
    }

    Alert.alert(
      "Reset App Data",
      "This will permanently remove your local tasks, notification history and pending sync operations for this account.\n\nYour Supabase cloud data and account will NOT be deleted.\n\nThis action cannot be undone.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Reset Data",
          style: "destructive",
          onPress: performReset,
        },
      ]
    );
  };

  const performReset = async () => {
    if (!userId) {
      return;
    }

    setResetLoading(true);

    try {
      // Cancel native notifications and clear notification history.
      await clearLocalNotifications(userId);

      // Clear this user's local tasks and pending sync operations.
      await clearLocalUserData(userId);

      Alert.alert(
        "App Data Reset",
        "Your local tasks, notifications and pending sync operations have been cleared.\n\nYour cloud account and Supabase data remain unchanged."
      );
    } catch (error) {
      console.error("APP RESET ERROR:", error);

      Alert.alert(
        "Reset Failed",
        "Unable to completely reset local app data. Please try again."
      );
    } finally {
      setResetLoading(false);
    }
  };

  // ===================================================
  // LOGOUT
  // ===================================================

  const performLogout = async () => {
    if (logoutLoading) {
      return;
    }

    setLogoutLoading(true);

    try {
      await logout();

      // Let the root route handle the unauthenticated redirect.
      router.replace("/");
    } catch (error) {
      console.error("LOGOUT ERROR:", error);

      Alert.alert(
        "Logout Failed",
        "Unable to sign out. Please try again."
      );
    } finally {
      setLogoutLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      "Sign Out",
      "Are you sure you want to sign out of Kry-Task?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: performLogout,
        },
      ]
    );
  };

  // ===================================================
  // SETTING ROW
  // ===================================================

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

  // ===================================================
  // LOADING
  // ===================================================

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" />

        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={C.red}
          />

          <Text style={styles.loadingText}>
            Loading profile...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ===================================================
  // UI
  // ===================================================

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      <View style={styles.container}>
        {/* HEADER */}

        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <ArrowLeft size={22} color={C.white} />
          </Pressable>

          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              My Profile
            </Text>

            <Text style={styles.headerSubtitle}>
              Manage your account and app
            </Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* PROFILE CARD */}

          <View style={styles.profileCard}>
            <Pressable
              onPress={chooseProfilePicture}
              style={styles.avatarContainer}
            >
              {profileImage ? (
                <Image
                  source={{ uri: profileImage }}
                  style={styles.avatarImage}
                />
              ) : (
                <View style={styles.avatar}>
                  <UserRound
                    size={39}
                    color={C.white}
                  />
                </View>
              )}

              <View style={styles.cameraButton}>
                <Camera
                  size={15}
                  color={C.white}
                />
              </View>
            </Pressable>

            <Text style={styles.profileName}>
              {name}
            </Text>

            <Text style={styles.profileEmail}>
              {email || "Add your email address"}
            </Text>

            <View style={styles.accountBadge}>
              <ShieldCheck
                size={13}
                color={C.green}
              />

              <Text style={styles.accountBadgeText}>
                Kry-Task Account
              </Text>
            </View>

            <View style={styles.profileActions}>
              <Pressable
                onPress={openEditModal}
                style={styles.editProfileButton}
              >
                <Edit3 size={15} color={C.white} />

                <Text style={styles.editProfileText}>
                  Edit Profile
                </Text>
              </Pressable>

              <Pressable
                onPress={chooseProfilePicture}
                style={styles.photoButton}
              >
                <ImagePlus
                  size={17}
                  color={C.red}
                />
              </Pressable>

              {profileImage && (
                <Pressable
                  onPress={removeProfilePicture}
                  style={styles.photoButton}
                >
                  <Trash2
                    size={17}
                    color={C.red}
                  />
                </Pressable>
              )}
            </View>
          </View>

          {/* ACCOUNT SETTINGS */}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              ACCOUNT
            </Text>
          </View>

          <View style={styles.settingsCard}>
            <SettingRow
              icon={
                <UserRound
                  size={19}
                  color={C.white}
                />
              }
              title="Personal Information"
              subtitle="Update your local profile details"
              onPress={openEditModal}
            />

            <View style={styles.rowDivider} />

            <SettingRow
              icon={
                <Bell
                  size={19}
                  color={C.white}
                />
              }
              title="Notification History"
              subtitle="View and manage your notifications"
              onPress={() => router.push("/notifications")}
            />
          </View>

          {/* NOTIFICATION PREFERENCE */}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              PREFERENCES
            </Text>
          </View>

          <View style={styles.preferenceCard}>
            <View style={styles.preferenceLeft}>
              <View style={styles.settingIcon}>
                <Bell
                  size={19}
                  color={C.white}
                />
              </View>

              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>
                  Push Notifications
                </Text>

                <Text style={styles.settingSubtitle}>
                  {notificationsEnabled
                    ? "Task reminders are enabled"
                    : "Phone notifications are turned off"}
                </Text>
              </View>
            </View>

            {notificationLoading ? (
              <ActivityIndicator color={C.red} />
            ) : (
              <Switch
                value={notificationsEnabled}
                onValueChange={handleNotificationToggle}
                trackColor={{
                  false: "#444444",
                  true: "rgba(240,68,82,0.55)",
                }}
                thumbColor={
                  notificationsEnabled
                    ? C.red
                    : "#D4D4D8"
                }
                ios_backgroundColor="#444444"
              />
            )}
          </View>

          <Text style={styles.preferenceDescription}>
            Turning this off disables phone notifications.
            Your in-app notification history remains available.
          </Text>

          {/* APP MANAGEMENT */}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              APP MANAGEMENT
            </Text>
          </View>

          <View style={styles.settingsCard}>
            <SettingRow
              icon={
                <RefreshCw
                  size={19}
                  color={C.red}
                />
              }
              title="Reset App Data"
              subtitle="Clear local tasks and pending sync data"
              onPress={handleResetApp}
              danger
            />

            <View style={styles.rowDivider} />

            <SettingRow
              icon={
                <HelpCircle
                  size={19}
                  color={C.white}
                />
              }
              title="Help & Support"
              subtitle="Learn how to use Kry-Task"
              onPress={() => setHelpVisible(true)}
            />

            <View style={styles.rowDivider} />

            <SettingRow
              icon={
                <ShieldCheck
                  size={19}
                  color={C.white}
                />
              }
              title="Privacy & Security"
              subtitle="Understand your local and cloud data"
              onPress={() =>
                Alert.alert(
                  "Privacy & Security",
                  "Kry-Task stores authentication tokens securely on your device. Local task data is stored in SQLite, while your cloud account data is managed through Supabase."
                )
              }
            />
          </View>

          {/* LOGOUT */}

          <Pressable
            onPress={handleLogout}
            disabled={logoutLoading}
            style={styles.logoutButton}
          >
            {logoutLoading ? (
              <ActivityIndicator color={C.red} />
            ) : (
              <>
                <LogOut
                  size={18}
                  color={C.red}
                />

                <Text style={styles.logoutText}>
                  Sign Out
                </Text>
              </>
            )}
          </Pressable>

          <Text style={styles.versionText}>
            KRY-TASK · VERSION 1.0.0
          </Text>

          <Text style={styles.footerText}>
            Stay organized. Stay focused.
          </Text>
        </ScrollView>
      </View>

      {/* ================================================= */}
      {/* EDIT PROFILE MODAL */}
      {/* ================================================= */}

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

            <Text style={styles.inputLabel}>
              FULL NAME
            </Text>

            <View style={styles.inputContainer}>
              <UserRound
                size={18}
                color={C.muted}
              />

              <TextInput
                value={editingName}
                onChangeText={setEditingName}
                placeholder="Enter your name"
                placeholderTextColor={C.muted}
                style={styles.input}
                maxLength={60}
              />
            </View>

            <Text style={styles.inputLabel}>
              EMAIL ADDRESS
            </Text>

            <View style={styles.inputContainer}>
              <Mail
                size={18}
                color={C.muted}
              />

              <TextInput
                value={editingEmail}
                onChangeText={setEditingEmail}
                placeholder="Enter your email"
                placeholderTextColor={C.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>

            <Text style={styles.modalHint}>
              These details are saved as local profile preferences.
              They do not change your Supabase login credentials.
            </Text>

            <Pressable
              onPress={saveProfile}
              style={styles.saveButton}
            >
              <Check
                size={18}
                color={C.white}
              />

              <Text style={styles.saveButtonText}>
                Save Changes
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ================================================= */}
      {/* HELP & SUPPORT MODAL */}
      {/* ================================================= */}

      <Modal
        visible={helpVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setHelpVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.helpModal}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  Help & Support
                </Text>

                <Text style={styles.helpSubtitle}>
                  Kry-Task user guide
                </Text>
              </View>

              <Pressable
                onPress={() => setHelpVisible(false)}
                style={styles.closeButton}
              >
                <X size={20} color={C.white} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
            >
              <HelpItem
                icon={
                  <Smartphone
                    size={18}
                    color={C.red}
                  />
                }
                title="Managing Tasks"
                description="Create tasks from the Add Task screen. Select a date, title, priority and category. You can update or delete tasks from your task list."
              />

              <HelpItem
                icon={
                  <Bell
                    size={18}
                    color={C.red}
                  />
                }
                title="Notifications"
                description="Enable Push Notifications in your Profile to receive task reminders. Your device must also allow notifications for Kry-Task."
              />

              <HelpItem
                icon={
                  <RefreshCw
                    size={18}
                    color={C.red}
                  />
                }
                title="Local Storage & Sync"
                description="Tasks are stored locally on your device. Pending sync operations are kept until synchronization can be completed."
              />

              <HelpItem
                icon={
                  <Trash2
                    size={18}
                    color={C.red}
                  />
                }
                title="Reset App Data"
                description="Reset App Data removes this account's local tasks, notification history and pending sync operations. It does not delete your Supabase cloud data."
              />

              <HelpItem
                icon={
                  <ShieldCheck
                    size={18}
                    color={C.red}
                  />
                }
                title="Account Security"
                description="Your login session is stored using secure device storage. Signing out removes the locally stored authentication tokens."
              />

              <View style={styles.helpNote}>
                <Info
                  size={17}
                  color={C.muted}
                />

                <Text style={styles.helpNoteText}>
                  If you experience a technical issue, check your
                  internet connection, notification permissions and
                  app version before trying again.
                </Text>
              </View>
            </ScrollView>

            <Pressable
              onPress={() => setHelpVisible(false)}
              style={styles.saveButton}
            >
              <Check
                size={18}
                color={C.white}
              />

              <Text style={styles.saveButtonText}>
                Got It
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// =====================================================
// HELP ITEM
// =====================================================

function HelpItem({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <View style={styles.helpItem}>
      <View style={styles.helpIcon}>
        {icon}
      </View>

      <View style={styles.helpTextContainer}>
        <Text style={styles.helpItemTitle}>
          {title}
        </Text>

        <Text style={styles.helpItemDescription}>
          {description}
        </Text>
      </View>
    </View>
  );
}

// =====================================================
// STYLES
// =====================================================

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

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },

  loadingText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "600",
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

  scrollContent: {
    paddingBottom: 35,
  },

  profileCard: {
    alignItems: "center",
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 22,
    padding: 22,
  },

  avatarContainer: {
    position: "relative",
    marginBottom: 13,
  },

  avatar: {
    width: 86,
    height: 86,
    borderRadius: 28,
    backgroundColor: "#302126",
    borderWidth: 2,
    borderColor: "rgba(240,68,82,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },

  avatarImage: {
    width: 86,
    height: 86,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: "rgba(240,68,82,0.65)",
  },

  cameraButton: {
    position: "absolute",
    right: -5,
    bottom: -4,
    width: 29,
    height: 29,
    borderRadius: 11,
    backgroundColor: C.red,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: C.surface,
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
    marginTop: 13,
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

  profileActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    width: "100%",
    marginTop: 20,
  },

  editProfileButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.red,
    borderRadius: 12,
    paddingVertical: 13,
  },

  editProfileText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "700",
  },

  photoButton: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionHeader: {
    marginTop: 26,
    marginBottom: 13,
  },

  sectionTitle: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.3,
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

  preferenceCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },

  preferenceLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },

  preferenceDescription: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 9,
    marginHorizontal: 3,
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
    marginTop: 25,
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

  footerText: {
    color: "#55555C",
    fontSize: 10,
    textAlign: "center",
    marginTop: 7,
  },

  // MODALS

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
    marginBottom: 22,
  },

  modalTitle: {
    color: C.white,
    fontSize: 19,
    fontWeight: "800",
  },

  closeButton: {
    width: 35,
    height: 35,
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

  modalHint: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 12,
  },

  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.red,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 22,
  },

  saveButtonText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
  },

  // HELP MODAL

  helpModal: {
    backgroundColor: C.surface,
    borderRadius: 21,
    padding: 20,
    borderWidth: 1,
    borderColor: C.border,
    maxHeight: "85%",
  },

  helpSubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5,
  },

  helpItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },

  helpIcon: {
    width: 37,
    height: 37,
    borderRadius: 11,
    backgroundColor: C.surface2,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  helpTextContainer: {
    flex: 1,
  },

  helpItemTitle: {
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 5,
  },

  helpItemDescription: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
  },

  helpNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    backgroundColor: C.surface2,
    padding: 12,
    borderRadius: 12,
    marginTop: 16,
  },

  helpNoteText: {
    flex: 1,
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
  },
});
