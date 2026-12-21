import { z } from "zod";

export const startConversationSchema = z.object({
  userId: z.string().trim().min(1).max(100),
});

export const sendMessageSchema = z.object({
  id: z.uuid(),
  content: z
    .string()
    .trim()
    .min(1, "Enter a message")
    .max(4000, "Messages can contain up to 4,000 characters"),
});

export const readMessagesSchema = z.object({
  throughId: z.string().min(1).max(100),
});

export type ChatUser = {
  id: string;
  name: string;
  image: string | null;
  role: "STUDENT" | "MENTOR" | "ADMIN" | "COMPANY";
  profile: { headline: string | null } | null;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  isRead: boolean;
  isSystem?: boolean;
  createdAt: string;
};

export type ChatConversation = {
  id: string;
  user: ChatUser;
  updatedAt: string;
  lastMessage: ChatMessage | null;
  unreadCount: number;
};

export type ChatMessagePage = {
  messages: ChatMessage[];
  nextCursor: string | null;
};
