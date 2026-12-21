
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
  Keyboard,
} from "react-native";

import * as SecureStore from "expo-secure-store";
import Markdown from "react-native-markdown-display";

import {
  Bot,
  User,
  Send,
  MessageCircle,
  Database,
} from "lucide-react-native";

// --------------------------------------------------
// API CONFIGURATION
// --------------------------------------------------

const API_BASE_URL = "http://192.168.43.131:8000";

const CHAT_ENDPOINT = `${API_BASE_URL}/rag/chat`;
const INDEX_ENDPOINT = `${API_BASE_URL}/rag/index-tasks`;

// --------------------------------------------------
// TYPES
// --------------------------------------------------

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

type IndexResponse = {
  success?: boolean;
  indexed_count?: number;
  message?: string;
  detail?: string | Array<{ msg?: string }>;
};

// --------------------------------------------------
// MARKDOWN CLEANER
// --------------------------------------------------

const cleanMarkdown = (text: string): string => {
  let result = text.trim();

  // Remove outer Markdown code fences if the AI wraps
  // its entire response inside ```markdown ... ```
  result = result.replace(
    /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i,
    "$1"
  );

  // Convert escaped Markdown characters into real Markdown.
  // Example: \*\*Important\*\* becomes **Important**
  result = result.replace(/\\([*_~`#[\]])/g, "$1");

  return result.trim();
};

// --------------------------------------------------
// SCREEN
// --------------------------------------------------

export default function AIGenerationScreen() {
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isIndexing, setIsIndexing] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      text:
        "Hey! I'm your **Kry-Task AI Assistant**. 👋\n\nI can help you manage tasks, plan your day, organize projects, and improve your productivity.\n\nWhat would you like to do?",
      sender: "ai",
    },
  ]);

  // --------------------------------------------------
  // ACCESS TOKEN
  // --------------------------------------------------

  const getAccessToken = async (): Promise<string> => {
    const token = await SecureStore.getItemAsync("access_token");

    if (!token) {
      throw new Error(
        "Authentication token not found. Please log in again."
      );
    }

    return token;
  };

  // --------------------------------------------------
  // API ERROR HANDLER
  // --------------------------------------------------

  const getErrorMessage = (
    detail?: string | Array<{ msg?: string }>,
    fallback = "Something went wrong."
  ) => {
    if (typeof detail === "string") {
      return detail;
    }

    if (Array.isArray(detail)) {
      return detail
        .map((item) => item.msg ?? "Invalid request")
        .join("\n");
    }

    return fallback;
  };

  // --------------------------------------------------
  // INDEX TASKS
  // --------------------------------------------------

  const handleIndexTasks = async () => {
    if (isIndexing) return;

    Keyboard.dismiss();
    setIsIndexing(true);

    try {
      const token = await getAccessToken();

      const response = await fetch(INDEX_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const responseData: IndexResponse = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            responseData.detail,
            "Unable to index your tasks."
          )
        );
      }

      Alert.alert(
        "Task Indexing Completed",
        `${responseData.message ?? "Task indexing completed successfully."}\n\nIndexed tasks: ${responseData.indexed_count ?? 0}`
      );

      console.log("RAG INDEXING RESULT:", responseData);
    } catch (error) {
      console.error("KRY TASK INDEXING ERROR:", error);

      Alert.alert(
        "Indexing Failed",
        error instanceof Error
          ? error.message
          : "Something went wrong while indexing tasks."
      );
    } finally {
      setIsIndexing(false);
    }
  };

  // --------------------------------------------------
  // SEND MESSAGE
  // --------------------------------------------------

  const handleSendMessage = async (customMessage?: string) => {
    const trimmedMessage = (customMessage ?? message).trim();

    if (!trimmedMessage || isSending) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: trimmedMessage,
      sender: "user",
    };

    setMessages((previous) => [...previous, userMessage]);
    setMessage("");
    setIsSending(true);

    // Keep the latest conversation visible.
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({
        animated: true,
      });
    }, 100);

    try {
      const token = await getAccessToken();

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

      const responseData: ChatResponse = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            responseData.detail,
            responseData.message ??
              "Unable to get a response from Kry AI."
          )
        );
      }

      const aiAnswer =
        responseData.answer ??
        responseData.message ??
        "The backend responded, but no answer was returned.";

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

      setMessages((previous) => [
        ...previous,
        {
          id: `${Date.now()}-error`,
          text: `Sorry, I couldn't process your request.\n\n${errorText}`,
          sender: "ai",
        },
      ]);
    } finally {
      setIsSending(false);

      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({
          animated: true,
        });
      }, 150);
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
  // RENDER MESSAGE
  // --------------------------------------------------

  const renderMessage = (item: Message) => {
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
            <Bot size={15} color={COLORS.red} />
          </View>
        )}

        <View
          style={[
            styles.messageBubble,
            isAI ? styles.aiBubble : styles.userBubble,
          ]}
        >
          {isAI ? (
            <Markdown
              style={markdownStyles}
              mergeStyle={true}
              rules={{
                // Make bold text clearly visible.
                strong: (node, children, parent, styles) => (
                  <Text key={node.key} style={styles.strong}>
                    {children}
                  </Text>
                ),
              }}
            >
              {cleanMarkdown(item.text)}
            </Markdown>
          ) : (
            <Text style={styles.userMessageText}>
              {item.text}
            </Text>
          )}
        </View>

        {!isAI && (
          <View style={styles.userAvatar}>
            <User size={15} color={COLORS.white} />
          </View>
        )}
      </View>
    );
  };

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 85 : 0}
    >
      {/* HEADER */}

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.botAvatar}>
            <Bot size={22} color={COLORS.white} />
            <View style={styles.onlineIndicator} />
          </View>

          <View style={styles.headerTextContainer}>
            <Text style={styles.heading}>
              Kry AI Assistant
            </Text>

            <Text style={styles.statusText}>
              {isIndexing
                ? "Indexing your tasks..."
                : isSending
                ? "Generating response..."
                : "Ready to assist"}
            </Text>
          </View>
        </View>

        <Pressable
          style={[
            styles.indexButton,
            isIndexing && styles.indexButtonDisabled,
          ]}
          onPress={handleIndexTasks}
          disabled={isIndexing}
        >
          {isIndexing ? (
            <ActivityIndicator
              size="small"
              color={COLORS.white}
            />
          ) : (
            <Database size={15} color={COLORS.white} />
          )}

          <Text style={styles.indexButtonText}>
            {isIndexing ? "Indexing..." : "Index Tasks"}
          </Text>
        </Pressable>
      </View>

      {/* CHAT AREA */}

      <ScrollView
        ref={scrollViewRef}
        style={styles.chatArea}
        contentContainerStyle={styles.chatContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={() =>
          scrollViewRef.current?.scrollToEnd({
            animated: true,
          })
        }
      >
        <View style={styles.dateDivider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dateText}>TODAY</Text>
          <View style={styles.dividerLine} />
        </View>

        {messages.map(renderMessage)}

        {/* LOADING */}

        {isSending && (
          <View style={styles.loadingRow}>
            <View style={styles.messageAvatar}>
              <Bot size={15} color={COLORS.red} />
            </View>

            <View style={styles.loadingBubble}>
              <ActivityIndicator
                size="small"
                color={COLORS.red}
              />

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

      {/* INPUT - MOVES ABOVE KEYBOARD */}

      <View style={styles.inputSection}>
        <View style={styles.inputBox}>
          <TextInput
            ref={inputRef}
            value={message}
            onChangeText={setMessage}
            placeholder="Ask Kry AI anything..."
            placeholderTextColor="#77777F"
            style={styles.textInput}
            multiline
            maxLength={1000}
            editable={!isSending}
            returnKeyType="default"
            blurOnSubmit={false}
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
              <ActivityIndicator
                size="small"
                color={COLORS.white}
              />
            ) : (
              <Send size={17} color={COLORS.white} />
            )}
          </Pressable>
        </View>

        <View style={styles.inputHintRow}>
          <MessageCircle size={11} color={COLORS.muted} />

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
  blue: "#60A5FA",
};

// --------------------------------------------------
// MARKDOWN STYLES
// --------------------------------------------------

const markdownStyles = StyleSheet.create({
  body: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 21,
  },

  heading1: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: "800",
    lineHeight: 30,
    marginTop: 12,
    marginBottom: 10,
  },

  heading2: {
    color: COLORS.white,
    fontSize: 19,
    fontWeight: "800",
    lineHeight: 26,
    marginTop: 12,
    marginBottom: 8,
  },

  heading3: {
    color: COLORS.red,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 23,
    marginTop: 10,
    marginBottom: 6,
  },

  paragraph: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 3,
    marginBottom: 9,
  },

  strong: {
    color: COLORS.white,
    fontWeight: "800",
  },

  em: {
    color: "#D5D5D8",
    fontStyle: "italic",
  },

  link: {
    color: COLORS.blue,
    textDecorationLine: "underline",
    fontWeight: "600",
  },

  blockquote: {
    backgroundColor: "#222226",
    borderLeftColor: COLORS.red,
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginVertical: 9,
  },

  bullet_list: {
    marginVertical: 5,
  },

  ordered_list: {
    marginVertical: 5,
  },

  list_item: {
    marginVertical: 3,
  },

  bullet_list_icon: {
    color: COLORS.red,
    fontSize: 13,
  },

  ordered_list_icon: {
    color: COLORS.red,
    fontWeight: "700",
  },

  code_inline: {
    color: "#F9A8D4",
    backgroundColor: "#29202A",
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    paddingHorizontal: 5,
  },

  fence: {
    color: "#E5E7EB",
    backgroundColor: "#101014",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    padding: 12,
    marginVertical: 9,
    fontSize: 11,
    lineHeight: 18,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },

  code_block: {
    color: "#E5E7EB",
    backgroundColor: "#101014",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    padding: 12,
    marginVertical: 9,
    fontSize: 11,
    lineHeight: 18,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },

  hr: {
    backgroundColor: COLORS.border,
    height: 1,
    marginVertical: 12,
  },

  table: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 7,
  },

  th: {
    backgroundColor: "#29292E",
    color: COLORS.white,
    fontWeight: "800",
    padding: 7,
  },

  td: {
    color: COLORS.text,
    padding: 7,
    borderColor: COLORS.border,
  },
});

// --------------------------------------------------
// MAIN STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  // HEADER

  header: {
    minHeight: 76,
    paddingHorizontal: 14,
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
    flex: 1,
  },

  headerTextContainer: {
    flexShrink: 1,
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

  statusText: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 5,
  },

  // INDEX BUTTON

  indexButton: {
    minHeight: 36,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.red,
    borderRadius: 9,
    marginLeft: 8,
  },

  indexButtonDisabled: {
    opacity: 0.65,
  },

  indexButtonText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "700",
  },

  // CHAT

  chatArea: {
    flex: 1,
  },

  chatContent: {
    padding: 16,
    paddingBottom: 25,
    flexGrow: 1,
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

  userMessageText: {
    color: COLORS.white,
    fontSize: 12,
    lineHeight: 19,
  },

  // LOADING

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

  // QUICK PROMPTS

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

  // INPUT

  inputSection: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 12 : 10,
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
    fontSize: 13,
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
