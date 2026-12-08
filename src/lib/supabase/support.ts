import { z } from "zod";

export const MAX_SUPPORT_MESSAGE_LENGTH = 2000;

export const SUPPORT_TICKET_TYPES = [
  { value: "general", label: "General Question" },
  { value: "order_issue", label: "Order Issue" },
  { value: "payment", label: "Payment" },
  { value: "delivery", label: "Delivery" },
  { value: "complaint", label: "Complaint" },
] as const;

export type SupportTicketType = (typeof SUPPORT_TICKET_TYPES)[number]["value"];

export type SupportTicketStatus =
  | "open"
  | "in_progress"
  | "resolved"
  | "closed"
  | string;

export interface SupportTicket {
  id: string;
  ticket_number: string;
  user_id: string;
  order_id: string | null;
  subject: string;
  type: SupportTicketType | string;
  priority: string;
  status: SupportTicketStatus;
  created_at: string;
  last_activity?: string;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_role: "customer" | "admin" | string;
  body: string;
  created_at: string;
}

export interface CustomerOrderOption {
  id: string;
  status: string;
  total_amount?: number | null;
  total?: number | null;
  created_at: string;
}

export const createTicketSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, "Subject must be at least 3 characters.")
    .max(160, "Subject must be 160 characters or less."),
  type: z.enum(
    ["general", "order_issue", "payment", "delivery", "complaint"],
    { message: "Please select a valid ticket category." }
  ),
  order_id: z.string().trim().optional().or(z.literal("")),
  message: z
    .string()
    .trim()
    .min(1, "Please describe how we can help.")
    .max(
      MAX_SUPPORT_MESSAGE_LENGTH,
      `Message cannot exceed ${MAX_SUPPORT_MESSAGE_LENGTH} characters.`
    ),
});

export const replyMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Please enter a reply.")
    .max(
      MAX_SUPPORT_MESSAGE_LENGTH,
      `Message cannot exceed ${MAX_SUPPORT_MESSAGE_LENGTH} characters.`
    ),
});

export function isTicketReplyable(status?: string | null): boolean {
  const normalized = (status || "").toLowerCase();
  return normalized === "open" || normalized === "in_progress";
}

export function getTicketTypeLabel(type?: string | null): string {
  const match = SUPPORT_TICKET_TYPES.find((t) => t.value === type);
  if (match) return match.label;
  if (!type) return "General";
  return type
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getTicketStatusMeta(status?: string | null): {
  label: string;
  className: string;
  dotClassName: string;
} {
  switch ((status || "").toLowerCase()) {
    case "open":
      return {
        label: "Open",
        className: "bg-red-50 text-[var(--color-primary)] border-red-200",
        dotClassName: "bg-[var(--color-primary)]",
      };
    case "in_progress":
      return {
        label: "In Progress",
        className: "bg-amber-50 text-amber-800 border-amber-200",
        dotClassName: "bg-amber-500",
      };
    case "resolved":
      return {
        label: "Resolved",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dotClassName: "bg-emerald-500",
      };
    case "closed":
      return {
        label: "Closed",
        className: "bg-gray-100 text-gray-700 border-gray-200",
        dotClassName: "bg-gray-500",
      };
    default:
      return {
        label: status || "Open",
        className: "bg-gray-100 text-gray-700 border-gray-200",
        dotClassName: "bg-gray-500",
      };
  }
}

export function formatSupportRelativeTime(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatSupportDateTime(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-NG", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function generateFallbackTicketNumber(): string {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `TKT-${randomDigits}`;
}
