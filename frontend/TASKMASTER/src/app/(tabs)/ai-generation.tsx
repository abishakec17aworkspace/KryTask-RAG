import React, { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";

import * as SecureStore from "expo-secure-store";

import {
  Bot,
  User,
  Send,
  MessageCircle,
} from "lucide-react-native";

// --------------------------------------------------
// API CONFIGURATION
// --------------------------------------------------

// Replace this with your computer's current IPv4 address.
// Example: http://192.168.1.100:8000
//
// Do not use localhost when testing from a physical phone.
const API_BASE_URL = "http://192.168.43.131:8000";

const CHAT_ENDPOINT = `${API_BASE_URL}/rag/chat`;

type Message = {
  id: string;
  text: string;
  sender: "user" | "ai";
};

type ChatResponse = {
  answer?: string;
  message?: string;
  detail?: string | Array<{ msg?: string }>;
};

export default function AIGenerationScreen() {
  const [message, setMessage] = useState("");

  const [isSending, setIsSending] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      text:
        "Hey! I'm your Kry-Task AI assistant. I can help you manage tasks, plan your day, organize projects, and improve your productivity. What would you like to do?",
      sender: "ai",
    },
  ]);

  // --------------------------------------------------
  // SEND MESSAGE TO RAG BACKEND
  // --------------------------------------------------

  const handleSendMessage = async (customMessage?: string) => {
    const trimmedMessage = (customMessage ?? message).trim();

    if (!trimmedMessage || isSending) {
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      text: trimmedMessage,
      sender: "user",
    };

    setMessages((previous) => [...previous, userMessage]);
    setMessage("");
    setIsSending(true);

    try {
      // 1. Get the Supabase access token from SecureStore.
      const token = await SecureStore.getItemAsync("access_token");

      if (!token) {
        throw new Error(
          "Authentication token not found. Please log in again."
        );
      }

      // 2. Send the question to the FastAPI RAG endpoint.
      const response = await fetch(CHAT_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question: trimmedMessage,
          top_k: 5,
        }),
      });

      // 3. Read the backend response.
      const responseData: ChatResponse = await response.json();

      if (!response.ok) {
        let errorMessage = "Unable to get a response from Kry AI.";

        if (typeof responseData.detail === "string") {
          errorMessage = responseData.detail;
        } else if (Array.isArray(responseData.detail)) {
          errorMessage = responseData.detail
            .map((item) => item.msg ?? "Invalid request")
            .join("\n");
        } else if (responseData.message) {
          errorMessage = responseData.message;
        }

        throw new Error(errorMessage);
      }

      // 4. Extract the AI-generated answer.
      const aiAnswer =
        responseData.answer ??
        responseData.message ??
        "The backend responded, but no answer field was found.";

      const aiMessage: Message = {
        id: `${Date.now()}-ai`,
        text: aiAnswer,
        sender: "ai",
      };

      setMessages((previous) => [...previous, aiMessage]);
    } catch (error) {
      console.error("KRY AI CHAT ERROR:", error);

      const errorText =
        error instanceof Error
          ? error.message
          : "Something went wrong while contacting Kry AI.";

      const errorMessage: Message = {
        id: `${Date.now()}-error`,
        text: `Sorry, I couldn't process your request.\n\n${errorText}`,
        sender: "ai",
      };

      setMessages((previous) => [...previous, errorMessage]);
    } finally {
      setIsSending(false);
    }
  };

  // --------------------------------------------------
  // QUICK PROMPTS
  // --------------------------------------------------

  const handleQuickPrompt = (prompt: string) => {
    if (isSending) return;

    handleSendMessage(prompt);
  };

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 85 : 0}
    >
      {/* HEADER */}

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.botAvatar}>
            <Bot size={22} color="#FFFFFF" />

            <View style={styles.onlineIndicator} />
          </View>

          <View>
            <Text style={styles.heading}>Kry AI Assistant</Text>

            <View style={styles.statusRow}>
              <Text style={styles.statusText}>
                {isSending ? "Generating response..." : "Ready to assist"}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* CHAT AREA */}

      <ScrollView
        ref={scrollViewRef}
        style={styles.chatArea}
        contentContainerStyle={styles.chatContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          scrollViewRef.current?.scrollToEnd({ animated: true })
        }
      >
        <View style={styles.dateDivider}>
          <View style={styles.dividerLine} />

          <Text style={styles.dateText}>TODAY</Text>

          <View style={styles.dividerLine} />
        </View>

        {/* CHAT MESSAGES */}

        {messages.map((item) => {
          const isAI = item.sender === "ai";

          return (
            <View
              key={item.id}
              style={[
                styles.messageRow,
                !isAI && styles.userMessageRow,
              ]}
            >
              {isAI && (
                <View style={styles.messageAvatar}>
                  <Bot size={15} color="#F04452" />
                </View>
              )}

              <View
                style={[
                  styles.messageBubble,
                  isAI ? styles.aiBubble : styles.userBubble,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    !isAI && styles.userMessageText,
                  ]}
                >
                  {item.text}
                </Text>
              </View>

              {!isAI && (
                <View style={styles.userAvatar}>
                  <User size={15} color="#FFFFFF" />
                </View>
              )}
            </View>
          );
        })}

        {/* AI LOADING INDICATOR */}

        {isSending && (
          <View style={styles.loadingRow}>
            <View style={styles.messageAvatar}>
              <Bot size={15} color="#F04452" />
            </View>

            <View style={styles.loadingBubble}>
              <ActivityIndicator size="small" color="#F04452" />

              <Text style={styles.loadingText}>
                Kry AI is thinking...
              </Text>
            </View>
          </View>
        )}

        {/* QUICK PROMPTS */}

        <View style={styles.quickPromptSection}>
          <Text style={styles.quickPromptHeading}>
            TRY ASKING
          </Text>

          <View style={styles.quickPrompts}>
            {[
              "Plan my day",
              "Create a study schedule",
              "Show my priorities",
              "Help me organize my projects",
            ].map((prompt) => (
              <Pressable
                key={prompt}
                style={[
                  styles.quickPrompt,
                  isSending && styles.disabledPrompt,
                ]}
                onPress={() => handleQuickPrompt(prompt)}
                disabled={isSending}
              >
                <Text style={styles.quickPromptText}>
                  {prompt}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* MESSAGE INPUT */}

      <View style={styles.inputSection}>
        <View style={styles.inputBox}>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Ask Kry AI anything..."
            placeholderTextColor="#77777F"
            style={styles.textInput}
            multiline
            maxLength={1000}
            editable={!isSending}
            onSubmitEditing={() => handleSendMessage()}
          />

          <Pressable
            onPress={() => handleSendMessage()}
            disabled={!message.trim() || isSending}
            style={[
              styles.sendButton,
              (!message.trim() || isSending) &&
                styles.disabledSendButton,
            ]}
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Send size={17} color="#FFFFFF" />
            )}
          </Pressable>
        </View>

        <View style={styles.inputHintRow}>
          <MessageCircle size={11} color="#77777F" />

          <Text style={styles.inputHint}>
            Your AI productivity assistant
          </Text>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// --------------------------------------------------
// COLORS
// --------------------------------------------------

const COLORS = {
  background: "#0B0B0D",
  surface: "#171719",
  surfaceLight: "#202023",
  border: "#2B2B30",
  red: "#F04452",
  white: "#FFFFFF",
  text: "#EAEAEA",
  muted: "#929299",
  green: "#4ADE80",
};

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  // Header

  header: {
    height: 76,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.background,
  },

  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  botAvatar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.red,
    justifyContent: "center",
    alignItems: "center",
  },

  onlineIndicator: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.green,
    borderWidth: 2,
    borderColor: COLORS.background,
  },

  heading: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },

  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5,
  },

  statusText: {
    color: COLORS.muted,
    fontSize: 9,
  },

  // Chat

  chatArea: {
    flex: 1,
  },

  chatContent: {
    padding: 16,
    paddingBottom: 25,
  },

  dateDivider: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginVertical: 12,
    marginBottom: 24,
  },

  dividerLine: {
    width: 48,
    height: 1,
    backgroundColor: COLORS.border,
  },

  dateText: {
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.2,
  },

  messageRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginBottom: 18,
  },

  userMessageRow: {
    justifyContent: "flex-end",
  },

  messageAvatar: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
  },

  userAvatar: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#303034",
    justifyContent: "center",
    alignItems: "center",
  },

  messageBubble: {
    maxWidth: "82%",
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 14,
  },

  aiBubble: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderBottomLeftRadius: 4,
  },

  userBubble: {
    backgroundColor: COLORS.red,
    borderBottomRightRadius: 4,
  },

  messageText: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 19,
  },

  userMessageText: {
    color: COLORS.white,
  },

  // Loading

  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 18,
  },

  loadingBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 14,
  },

  loadingText: {
    color: COLORS.muted,
    fontSize: 11,
  },

  // Quick Prompts

  quickPromptSection: {
    marginLeft: 38,
    marginTop: 5,
  },

  quickPromptHeading: {
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 10,
  },

  quickPrompts: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  quickPrompt: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 9,
  },

  disabledPrompt: {
    opacity: 0.5,
  },

  quickPromptText: {
    color: "#E5E5E5",
    fontSize: 10,
    fontWeight: "600",
  },

  // Input

  inputSection: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 18 : 70,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
  },

  inputBox: {
    minHeight: 50,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
  },

  textInput: {
    flex: 1,
    color: COLORS.white,
    fontSize: 12,
    maxHeight: 90,
    paddingVertical: 11,
  },

  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.red,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },

  disabledSendButton: {
    backgroundColor: "#493034",
  },

  inputHintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 9,
  },

  inputHint: {
    color: COLORS.muted,
    fontSize: 9,
  },
});
