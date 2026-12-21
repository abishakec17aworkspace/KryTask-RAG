import React, { useEffect, useRef, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Keyboard,
  StatusBar,
} from "react-native";

import * as SecureStore from "expo-secure-store";
import Markdown from "react-native-markdown-display";

import {
  Bot,
  User,
  Send,
  Database,
  ChevronDown,
  Plus,
  Sparkles,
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
// MARKDOWN CLEANER
// --------------------------------------------------

const cleanMarkdown = (text: string): string => {
  let result = text.trim();

  result = result.replace(
    /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i,
    "$1"
  );

  result = result.replace(/\\([*_~`#[\]])/g, "$1");

  return result.trim();
};

// --------------------------------------------------
// SCREEN
// --------------------------------------------------

export default function AIGenerationScreen() {
  const [message, setMessage] = useState("");

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      text:
        "Hey! I'm your **Kry-Task AI Assistant**. 👋\n\nI can help you manage tasks, plan your day, organize projects, and improve your productivity.\n\nWhat would you like to work on today?",
      sender: "ai",
    },
  ]);

  const [isSending, setIsSending] = useState(false);
  const [isIndexing, setIsIndexing] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const inputRef = useRef<TextInput | null>(null);

  // NEW: CHAT SCROLL REFERENCE

  const chatScrollRef = useRef<ScrollView | null>(null);

  const hasUserSentMessage = messages.some(
    (item) => item.sender === "user"
  );

  // --------------------------------------------------
  // KEYBOARD EVENTS
  // --------------------------------------------------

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
      (event) => {
        setIsKeyboardVisible(true);
        setKeyboardHeight(event.endCoordinates.height);
      }
    );

    const hideSubscription = Keyboard.addListener(
      hideEvent,
      () => {
        setIsKeyboardVisible(false);
        setKeyboardHeight(0);
      }
    );

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  // --------------------------------------------------
  // AUTOMATIC CHAT SCROLL
  // --------------------------------------------------

  const scrollToLatestMessage = () => {
    requestAnimationFrame(() => {
      chatScrollRef.current?.scrollToEnd({
        animated: true,
      });
    });
  };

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

      const responseData: IndexResponse =
        await response.json();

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
    const trimmedMessage = (
      customMessage ?? message
    ).trim();

    if (!trimmedMessage || isSending) return;

    const userMessage: Message = {
      id: `${Date.now()}-user`,
      text: trimmedMessage,
      sender: "user",
    };

    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    setMessage("");
    setIsSending(true);

    // Scroll to the newly added user message.
    scrollToLatestMessage();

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

      const responseData: ChatResponse =
        await response.json();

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

      setMessages((previous) => [
        ...previous,
        {
          id: `${Date.now()}-ai`,
          text: aiAnswer,
          sender: "ai",
        },
      ]);

      scrollToLatestMessage();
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

      scrollToLatestMessage();
    } finally {
      setIsSending(false);
    }
  };

  // --------------------------------------------------
  // NEW CHAT
  // --------------------------------------------------

  const handleNewChat = () => {
    if (isSending) return;

    Keyboard.dismiss();
    setMessage("");

    setMessages([
      {
        id: `${Date.now()}-welcome`,
        text:
          "Hey! I'm your **Kry-Task AI Assistant**. 👋\n\nWhat would you like to work on today?",
        sender: "ai",
      },
    ]);

    chatScrollRef.current?.scrollTo({
      y: 0,
      animated: false,
    });
  };

  // --------------------------------------------------
  // CLOSE KEYBOARD
  // --------------------------------------------------

  const handleCloseKeyboard = () => {
    Keyboard.dismiss();
    inputRef.current?.blur();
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
          styles.messageContainer,
          !isAI && styles.userMessageContainer,
        ]}
      >
        {isAI && (
          <View style={styles.aiAvatar}>
            <Bot size={17} color={COLORS.white} />
          </View>
        )}

        <View
          style={[
            styles.messageContent,
            isAI
              ? styles.aiMessageContent
              : styles.userMessageContent,
          ]}
        >
          {isAI ? (
            <Markdown
              style={markdownStyles}
              mergeStyle={true}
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
    <View style={styles.keyboardContainer}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={COLORS.background}
      />

      <View style={styles.container}>

        {/* HEADER */}

        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.headerAvatar}>
              <Bot size={21} color={COLORS.white} />
              <View style={styles.onlineIndicator} />
            </View>

            <View style={styles.headerInfo}>
              <Text style={styles.headerTitle}>
                Kry AI
              </Text>

              <Text style={styles.headerSubtitle}>
                {isSending
                  ? "Generating response..."
                  : isIndexing
                  ? "Indexing your tasks..."
                  : "Your productivity assistant"}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              style={styles.headerIconButton}
              onPress={handleIndexTasks}
              disabled={isIndexing}
              hitSlop={8}
            >
              {isIndexing ? (
                <ActivityIndicator
                  size="small"
                  color={COLORS.red}
                />
              ) : (
                <Database
                  size={18}
                  color={COLORS.white}
                />
              )}
            </Pressable>

            <Pressable
              style={styles.newChatButton}
              onPress={handleNewChat}
              disabled={isSending}
              hitSlop={8}
            >
              <Plus size={19} color={COLORS.white} />
            </Pressable>
          </View>
        </View>

        {/* CHAT MESSAGES */}

        <View style={styles.chatArea}>
          <ScrollView
            ref={chatScrollRef}
            style={styles.chatScroll}
            contentContainerStyle={styles.chatContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            nestedScrollEnabled
            onContentSizeChange={() => {
              chatScrollRef.current?.scrollToEnd({
                animated: true,
              });
            }}
          >
            <View style={styles.dateContainer}>
              <Text style={styles.dateText}>
                TODAY
              </Text>
            </View>

            {messages.map(renderMessage)}

            {isSending && (
              <View style={styles.messageContainer}>
                <View style={styles.aiAvatar}>
                  <Bot size={17} color={COLORS.white} />
                </View>

                <View style={styles.typingBubble}>
                  <ActivityIndicator
                    size="small"
                    color={COLORS.red}
                  />

                  <Text style={styles.typingText}>
                    Kry AI is thinking...
                  </Text>
                </View>
              </View>
            )}

            {!hasUserSentMessage && !isSending && (
              <View style={styles.welcomePrompts}>
                <View style={styles.promptTitleRow}>
                  <Sparkles
                    size={15}
                    color={COLORS.red}
                  />

                  <Text style={styles.promptTitle}>
                    GET STARTED
                  </Text>
                </View>

                {[
                  "Plan my day",
                  "Create a study schedule",
                  "Show my priorities",
                  "Help me organize my projects",
                ].map((prompt) => (
                  <Pressable
                    key={prompt}
                    style={styles.promptItem}
                    onPress={() => handleSendMessage(prompt)}
                  >
                    <Text style={styles.promptText}>
                      {prompt}
                    </Text>

                    <Send
                      size={14}
                      color={COLORS.muted}
                    />
                  </Pressable>
                ))}
              </View>
            )}
          </ScrollView>
        </View>

        {/* COMPOSER */}

        <View
          style={[
            styles.composerContainer,
            isKeyboardVisible && {
              bottom: Math.max(0, keyboardHeight),
            },
          ]}
        >
          <View style={styles.composer}>
            <TextInput
              ref={inputRef}
              value={message}
              onChangeText={setMessage}
              placeholder="Message Kry AI..."
              placeholderTextColor={COLORS.muted}
              style={styles.messageInput}
              multiline
              maxLength={1000}
              editable={!isSending}
              textAlignVertical="center"
              blurOnSubmit={false}
              returnKeyType="default"
            />

            {isKeyboardVisible && (
              <Pressable
                style={styles.keyboardButton}
                onPress={handleCloseKeyboard}
                hitSlop={8}
              >
                <ChevronDown
                  size={21}
                  color={COLORS.muted}
                />
              </Pressable>
            )}

            <Pressable
              style={[
                styles.sendButton,
                (!message.trim() || isSending) &&
                  styles.sendButtonDisabled,
              ]}
              onPress={() => handleSendMessage()}
              disabled={!message.trim() || isSending}
            >
              {isSending ? (
                <ActivityIndicator
                  size="small"
                  color={COLORS.white}
                />
              ) : (
                <Send
                  size={17}
                  color={COLORS.white}
                />
              )}
            </Pressable>
          </View>

          {!isKeyboardVisible && (
            <Text style={styles.composerFooter}>
              Kry-Task AI can make mistakes. Check important information.
            </Text>
          )}
        </View>

      </View>
    </View>
  );
}

// --------------------------------------------------
// MARKDOWN STYLES
// --------------------------------------------------

const markdownStyles = StyleSheet.create({
  body: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 22,
  },

  paragraph: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 3,
    marginBottom: 9,
  },

  heading1: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 13,
    marginBottom: 9,
  },

  heading2: {
    color: COLORS.white,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 12,
    marginBottom: 8,
  },

  heading3: {
    color: COLORS.red,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 10,
    marginBottom: 7,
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
  },

  blockquote: {
    backgroundColor: "#222226",
    borderLeftColor: COLORS.red,
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginVertical: 9,
  },

  bullet_list: {
    marginVertical: 6,
  },

  ordered_list: {
    marginVertical: 6,
  },

  list_item: {
    marginVertical: 4,
  },

  bullet_list_icon: {
    color: COLORS.red,
  },

  ordered_list_icon: {
    color: COLORS.red,
    fontWeight: "700",
  },

  code_inline: {
    color: "#F9A8D4",
    backgroundColor: "#29202A",
    fontSize: 12,
    fontFamily:
      Platform.OS === "ios" ? "Menlo" : "monospace",
  },

  fence: {
    color: "#E5E7EB",
    backgroundColor: "#101014",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    padding: 12,
    marginVertical: 10,
    fontSize: 12,
    lineHeight: 19,
    fontFamily:
      Platform.OS === "ios" ? "Menlo" : "monospace",
  },

  code_block: {
    color: "#E5E7EB",
    backgroundColor: "#101014",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    padding: 12,
    marginVertical: 10,
    fontSize: 12,
    lineHeight: 19,
  },

  hr: {
    backgroundColor: COLORS.border,
    height: 1,
    marginVertical: 13,
  },

  table: {
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  th: {
    backgroundColor: "#29292E",
    color: COLORS.white,
    fontWeight: "800",
    padding: 8,
  },

  td: {
    color: COLORS.text,
    padding: 8,
    borderColor: COLORS.border,
  },
});

// --------------------------------------------------
// COMPONENT STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  // HEADER

  header: {
    minHeight: 67,
    paddingHorizontal: 16,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    flex: 1,
  },

  headerAvatar: {
    width: 41,
    height: 41,
    borderRadius: 14,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },

  onlineIndicator: {
    position: "absolute",
    width: 10,
    height: 10,
    right: -2,
    bottom: -2,
    borderRadius: 6,
    backgroundColor: COLORS.green,
    borderWidth: 2,
    borderColor: COLORS.background,
  },

  headerInfo: {
    flex: 1,
  },

  headerTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "800",
  },

  headerSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 4,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  headerIconButton: {
    width: 37,
    height: 37,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  newChatButton: {
    width: 37,
    height: 37,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.red,
    borderRadius: 11,
  },

  // CHAT AREA

  chatArea: {
    flex: 1,
    overflow: "hidden",
  },

  chatScroll: {
    flex: 1,
  },

  chatContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 15,
    paddingBottom: 150,
  },

  dateContainer: {
    alignItems: "center",
    marginBottom: 23,
  },

  dateText: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  // MESSAGES

  messageContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginBottom: 19,
  },

  userMessageContainer: {
    justifyContent: "flex-end",
  },

  aiAvatar: {
    width: 31,
    height: 31,
    borderRadius: 11,
    backgroundColor: COLORS.red,
    justifyContent: "center",
    alignItems: "center",
  },

  userAvatar: {
    width: 29,
    height: 29,
    borderRadius: 10,
    backgroundColor: "#303034",
    justifyContent: "center",
    alignItems: "center",
  },

  messageContent: {
    maxWidth: "82%",
    paddingHorizontal: 14,
    paddingVertical: 11,
  },

  aiMessageContent: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    borderBottomLeftRadius: 4,
  },

  userMessageContent: {
    backgroundColor: COLORS.red,
    borderRadius: 17,
    borderBottomRightRadius: 4,
    maxWidth: "78%",
  },

  userMessageText: {
    color: COLORS.white,
    fontSize: 14,
    lineHeight: 21,
  },

  // LOADING

  typingBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 13,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
  },

  typingText: {
    color: COLORS.muted,
    fontSize: 11,
  },

  // STARTER PROMPTS

  welcomePrompts: {
    marginLeft: 39,
    marginTop: 3,
    marginBottom: 20,
    gap: 8,
  },

  promptTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 5,
  },

  promptTitle: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },

  promptItem: {
    minHeight: 43,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
  },

  promptText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "600",
  },

  // COMPOSER

  composerContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    elevation: 10,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: Platform.OS === "ios" ? 10 : 55,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  composer: {
    minHeight: 53,
    maxHeight: 110,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: "#39393F",
    borderRadius: 19,
    paddingLeft: 15,
    paddingRight: 7,
  },

  messageInput: {
    flex: 1,
    minHeight: 43,
    maxHeight: 80,
    paddingTop: 10,
    paddingBottom: 9,
    paddingRight: 8,
    color: COLORS.white,
    fontSize: 14,
    lineHeight: 20,
  },

  keyboardButton: {
    width: 34,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 3,
  },

  sendButton: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 3,
  },

  sendButtonDisabled: {
    backgroundColor: "#493034",
  },

  composerFooter: {
    color: COLORS.muted,
    fontSize: 9,
    textAlign: "center",
    marginTop: 8,
  },
});
