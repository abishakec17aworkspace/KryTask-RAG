
import React, { useEffect, useState } from "react";

import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
  Keyboard,
  Alert,
  ActivityIndicator,
} from "react-native";

import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";

import Landing from "../../../assets/images/dow.jpg";

import { loginUser, signupUser } from "../../services/authService";
import { useAuth } from "@/context/AuthContext";

export default function AuthScreen() {
  const [isLogin, setIsLogin] = useState(true);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const router = useRouter();

  const { setAuthenticatedSession } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // =====================================================
  // KEYBOARD VISIBILITY
  // =====================================================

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

  // =====================================================
  // HANDLE LOGIN / SIGNUP
  // =====================================================

  const handleSubmit = async () => {
    Keyboard.dismiss();

    // BASIC VALIDATION
    if (!email.trim() || !password.trim()) {
      Alert.alert(
        "Missing Fields",
        "Please enter your email and password."
      );
      return;
    }

    if (!isLogin && !name.trim()) {
      Alert.alert(
        "Missing Name",
        "Please enter your full name."
      );
      return;
    }

    if (!isLogin && password !== confirmPassword) {
      Alert.alert(
        "Password Mismatch",
        "Your passwords do not match."
      );
      return;
    }

    if (loading) return;

    setLoading(true);

    try {
      // =================================================
      // LOGIN
      // =================================================

      if (isLogin) {
        const result = await loginUser(
          email.trim(),
          password
        );

        if (
          !result.access_token ||
          !result.refresh_token
        ) {
          throw new Error(
            "Authentication tokens were not received."
          );
        }

        if (!result.user?.id) {
          throw new Error(
            "User ID was not received from the login API."
          );
        }

        // SAVE TOKENS
        await SecureStore.setItemAsync(
          "access_token",
          result.access_token
        );

        await SecureStore.setItemAsync(
          "refresh_token",
          result.refresh_token
        );

        // SET LOCAL AUTHENTICATED STATE
        // Supabase has already verified the credentials
        // through the login API.
        setAuthenticatedSession(
          String(result.user.id)
        );

        console.log("LOGIN SUCCESSFUL");
        console.log("USER ID:", result.user.id);

        Alert.alert(
          "Success",
          "Login successful!"
        );

        router.replace("/home");

      } else {

        // =================================================
        // SIGNUP
        // =================================================

        const result = await signupUser(
          email.trim(),
          password
        );

        // EMAIL CONFIRMATION REQUIRED
        if (
          result.requires_email_confirmation ||
          !result.access_token ||
          !result.refresh_token
        ) {
          Alert.alert(
            "Registration Successful",
            "Please check your email and confirm your account before logging in."
          );

          setIsLogin(true);
          setPassword("");
          setConfirmPassword("");

          return;
        }

        if (!result.user?.id) {
          throw new Error(
            "User ID was not received from the signup API."
          );
        }

        // SAVE TOKENS
        await SecureStore.setItemAsync(
          "access_token",
          result.access_token
        );

        await SecureStore.setItemAsync(
          "refresh_token",
          result.refresh_token
        );

        // SET LOCAL AUTHENTICATED STATE
        setAuthenticatedSession(
          String(result.user.id)
        );

        console.log("SIGNUP SUCCESSFUL");
        console.log("USER ID:", result.user.id);

        Alert.alert(
          "Success",
          "Account created successfully!"
        );

        router.replace("/home");
      }

    } catch (error) {
      console.log("AUTHENTICATION ERROR:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";

      Alert.alert(
        isLogin ? "Login Failed" : "Signup Failed",
        message
      );

    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // TOGGLE LOGIN / SIGNUP
  // =====================================================

  const toggleAuthMode = () => {
    if (loading) return;

    Keyboard.dismiss();

    setIsLogin((previous) => !previous);

    setPassword("");
    setConfirmPassword("");
  };

  // =====================================================
  // UI
  // =====================================================

  return (
    <View style={styles.container}>

      <Image
        source={Landing}
        style={styles.backgroundImage}
        resizeMode="cover"
      />

      <View style={styles.overlay} />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : "height"
        }
        keyboardVerticalOffset={0}
      >

        <View style={styles.contentArea}>

          {/* INTRO */}

          <View style={styles.intro}>

            <Text style={styles.heading}>
              {isLogin
                ? "Welcome Back."
                : "Get Started."}
            </Text>

            <Text style={styles.introText}>
              {isLogin
                ? "Stay focused, stay organized, and take control of your day. Login to continue your productivity journey with TaskMaster."
                : "Bring all your tasks, projects, and priorities together. Create your account and start organizing your day."}
            </Text>

          </View>

          {/* AUTH FORM */}

          <View
            style={[
              styles.authSection,
              {
                marginBottom: keyboardVisible
                  ? 12
                  : 60,
              },
            ]}
          >

            {/* FULL NAME */}

            {!isLogin && (
              <View style={styles.inputGroup}>

                <Text style={styles.label}>
                  Full Name
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder="Enter your name"
                  placeholderTextColor="#999"
                  value={name}
                  onChangeText={setName}
                  editable={!loading}
                  returnKeyType="next"
                />

              </View>
            )}

            {/* EMAIL */}

            <View style={styles.inputGroup}>

              <Text style={styles.label}>
                Email Address
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Enter your email"
                placeholderTextColor="#999"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={setEmail}
                editable={!loading}
                returnKeyType="next"
              />

            </View>

            {/* PASSWORD */}

            <View style={styles.inputGroup}>

              <Text style={styles.label}>
                Password
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                placeholderTextColor="#999"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                editable={!loading}
                returnKeyType={
                  isLogin ? "done" : "next"
                }
              />

            </View>

            {/* CONFIRM PASSWORD */}

            {!isLogin && (
              <View style={styles.inputGroup}>

                <Text style={styles.label}>
                  Confirm Password
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder="Confirm your password"
                  placeholderTextColor="#999"
                  secureTextEntry
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  editable={!loading}
                  returnKeyType="done"
                />

              </View>
            )}

            {/* FORGOT PASSWORD */}

            {isLogin && (
              <Pressable
                style={styles.forgotButton}
                onPress={() => {
                  Alert.alert(
                    "Forgot Password",
                    "Password reset is not configured yet."
                  );
                }}
              >
                <Text style={styles.forgotText}>
                  Forgot Password?
                </Text>
              </Pressable>
            )}

            {/* SUBMIT BUTTON */}

            <Pressable
              onPress={handleSubmit}
              disabled={loading}
              style={[
                styles.submitButton,
                loading && { opacity: 0.7 },
              ]}
            >

              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitText}>
                  {isLogin
                    ? "Login"
                    : "Create Account"}
                </Text>
              )}

            </Pressable>

            {/* SWITCH LOGIN / SIGNUP */}

            <View style={styles.footer}>

              <Text style={styles.footerText}>
                {isLogin
                  ? "Don't have an account? "
                  : "Already have an account? "}
              </Text>

              <Pressable
                onPress={toggleAuthMode}
                disabled={loading}
              >
                <Text style={styles.footerLink}>
                  {isLogin ? "Sign Up" : "Login"}
                </Text>
              </Pressable>

            </View>

          </View>

          {/* BOTTOM TEXT */}

          {!keyboardVisible && (
            <Text style={styles.bottomText}>
              Your productivity journey starts here.
            </Text>
          )}

        </View>

      </KeyboardAvoidingView>

    </View>
  );
}

// =====================================================
// STYLES
// =====================================================

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: "#080810",
  },

  backgroundImage: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },

  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 0, 0, 0.68)",
  },

  keyboardContainer: {
    flex: 1,
  },

  contentArea: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 12,
    justifyContent: "flex-end",
  },

  intro: {
    marginBottom: 20,
  },

  heading: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  introText: {
    color: "#D4D4DC",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 7,
    maxWidth: 340,
  },

  authSection: {
    width: "100%",
  },

  inputGroup: {
    marginBottom: 10,
  },

  label: {
    color: "#F4F4F5",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 5,
  },

  input: {
    height: 43,
    borderRadius: 9,
    paddingHorizontal: 13,
    color: "#FFFFFF",
    fontSize: 13,
    backgroundColor: "rgba(255,255,255,0.10)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },

  forgotButton: {
    alignSelf: "flex-end",
    marginBottom: 12,
  },

  forgotText: {
    color: "#C4A7FF",
    fontSize: 11,
    fontWeight: "600",
  },

  submitButton: {
    height: 46,
    borderRadius: 10,
    backgroundColor: "#7C3AED",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 3,
  },

  submitText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 15,
  },

  footerText: {
    color: "#B4B4BE",
    fontSize: 11,
  },

  footerLink: {
    color: "#C4A7FF",
    fontSize: 11,
    fontWeight: "700",
  },

  bottomText: {
    color: "#92929E",
    fontSize: 10,
    marginTop: 16,
    textAlign: "center",
  },

});
