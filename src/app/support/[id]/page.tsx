"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { useAuth } from "@/context/AuthContext";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  MAX_SUPPORT_MESSAGE_LENGTH,
  SupportMessage,
  SupportTicket,
  formatSupportDateTime,
  getTicketStatusMeta,
  getTicketTypeLabel,
  isTicketReplyable,
  replyMessageSchema,
} from "@/lib/supabase/support";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Send,
  LifeBuoy,
  AlertCircle,
  RefreshCw,
  Lock,
  Plus,
  Package,
  User,
  Headphones,
  Loader2,
} from "lucide-react";

export default function SupportTicketDetailPage() {
  const params = useParams();
  const ticketId = params.id as string;
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  const [replyBody, setReplyBody] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const loadTicketAndMessages = useCallback(async () => {
    if (authLoading) return;

    if (!isAuthenticated || !user?.id) {
      router.replace(
        `/login?next=${encodeURIComponent(`/support/${ticketId}`)}`
      );
      return;
    }

    if (!isSupabaseConfigured()) {
      setErrorMessage("Support service is not configured right now.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();

      const [ticketRes, messagesRes] = await Promise.all([
        supabase
          .from("support_tickets")
          .select(
            "id, ticket_number, user_id, order_id, subject, type, priority, status, created_at"
          )
          .eq("id", ticketId)
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("support_messages")
          .select("id, ticket_id, sender_id, sender_role, body, created_at")
          .eq("ticket_id", ticketId)
          .order("created_at", { ascending: true }),
      ]);

      if (ticketRes.error) {
        throw new Error(ticketRes.error.message);
      }

      if (!ticketRes.data) {
        setTicket(null);
        setMessages([]);
        return;
      }

      if (messagesRes.error) {
        throw new Error(messagesRes.error.message);
      }

      setTicket(ticketRes.data as SupportTicket);
      setMessages((messagesRes.data as SupportMessage[]) ?? []);
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Could not load this support conversation."
      );
    } finally {
      setIsLoading(false);
    }
  }, [authLoading, isAuthenticated, user?.id, ticketId, router]);

  useEffect(() => {
    loadTicketAndMessages();
  }, [loadTicketAndMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, scrollToBottom]);

  // Live updates with Supabase Realtime for new replies & status changes
  useEffect(() => {
    if (
      authLoading ||
      !isAuthenticated ||
      !user?.id ||
      !ticketId ||
      !isSupabaseConfigured()
    ) {
      return;
    }

    let supabase: ReturnType<typeof createClient>;
    try {
      supabase = createClient();
    } catch {
      return;
    }

    const channel = supabase
      .channel(`support-ticket-${ticketId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
          filter: `ticket_id=eq.${ticketId}`,
        },
        (payload) => {
          const incoming = payload.new as SupportMessage;
          if (!incoming?.id) return;

          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) {
              return prev;
            }
            return [...prev, incoming];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "support_tickets",
          filter: `id=eq.${ticketId}`,
        },
        (payload) => {
          const updated = payload.new as Partial<SupportTicket>;
          setTicket((prev) => (prev ? { ...prev, ...updated } : prev));
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      setIsRealtimeConnected(false);
      supabase.removeChannel(channel);
    };
  }, [authLoading, isAuthenticated, user?.id, ticketId]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    setReplyError(null);

    if (!ticket || !isTicketReplyable(ticket.status)) {
      setReplyError("This ticket is closed and cannot receive new replies.");
      return;
    }

    const parsed = replyMessageSchema.safeParse({ body: replyBody });
    if (!parsed.success) {
      const msg = parsed.error.flatten().fieldErrors.body?.[0];
      setReplyError(msg || "Please check your message.");
      return;
    }

    setIsSending(true);
    try {
      const supabase = createClient();
      const {
        data: { user: sbUser },
      } = await supabase.auth.getUser();

      if (!sbUser) {
        router.replace(
          `/login?next=${encodeURIComponent(`/support/${ticketId}`)}`
        );
        return;
      }

      const { data: inserted, error } = await supabase
        .from("support_messages")
        .insert({
          ticket_id: ticket.id,
          sender_id: sbUser.id,
          sender_role: "customer",
          body: parsed.data.body,
        })
        .select("id, ticket_id, sender_id, sender_role, body, created_at")
        .single();

      if (error) {
        throw new Error(error.message);
      }

      if (inserted) {
        const newMsg = inserted as SupportMessage;
        setMessages((prev) =>
          prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
        );
      }

      setReplyBody("");
    } catch (err: any) {
      const msg = err?.message || "Failed to send your reply.";
      setReplyError(msg);
      toast.error(msg);
    } finally {
      setIsSending(false);
    }
  };

  const statusMeta = getTicketStatusMeta(ticket?.status);
  const canReply = isTicketReplyable(ticket?.status);

  return (
    <div className="min-h-screen bg-[#FCFAF6] flex flex-col font-sans text-gray-900">
      <Header />

      <main className="flex-grow container mx-auto px-4 max-w-4xl py-6 md:py-10 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <Link
            href="/support"
            className="inline-flex items-center text-sm font-bold text-gray-600 hover:text-[var(--color-primary)] transition-colors bg-white px-4 py-2 rounded-full shadow-2xs border border-gray-200"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            All Tickets
          </Link>

          {isRealtimeConnected && (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Updates Active
            </div>
          )}
        </div>

        {isLoading || authLoading ? (
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="space-y-3 pb-5 border-b border-gray-100">
              <div className="h-5 w-32 rounded-md animate-shimmer" />
              <div className="h-7 w-2/3 rounded-md animate-shimmer" />
            </div>
            <div className="space-y-4">
              <div className="h-16 w-2/3 rounded-2xl animate-shimmer ml-auto" />
              <div className="h-16 w-2/3 rounded-2xl animate-shimmer" />
            </div>
          </div>
        ) : errorMessage ? (
          <div className="bg-white rounded-3xl p-10 border border-red-100 text-center max-w-lg mx-auto shadow-xs">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
            <h1 className="text-xl font-black text-gray-900 mb-2">
              Unable to load ticket
            </h1>
            <p className="text-sm text-gray-500 mb-6">{errorMessage}</p>
            <button
              type="button"
              onClick={loadTicketAndMessages}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--color-primary)] text-white font-bold text-sm hover:bg-red-700 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Retry
            </button>
          </div>
        ) : !ticket ? (
          <div className="bg-white rounded-3xl p-10 sm:p-12 border border-gray-100 text-center max-w-lg mx-auto shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-red-50 text-[var(--color-primary)] flex items-center justify-center mx-auto mb-4">
              <LifeBuoy className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-black text-gray-900 mb-2">
              Ticket not found
            </h1>
            <p className="text-sm text-gray-500 font-medium mb-8">
              This ticket does not exist or belongs to another account.
            </p>
            <Link
              href="/support"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--color-primary)] text-white font-bold text-sm hover:bg-red-700 transition-colors"
            >
              Back to My Tickets
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-gray-100 shadow-lg shadow-black/5 overflow-hidden flex flex-col flex-grow min-h-[540px]">
            {/* Ticket Header */}
            <div className="bg-gray-900 text-white p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black tracking-wider uppercase bg-white/15 text-white px-3 py-1 rounded-full">
                    {ticket.ticket_number || `#${ticket.id.slice(0, 8).toUpperCase()}`}
                  </span>
                  <span className="text-xs font-bold text-gray-300 bg-white/10 px-2.5 py-1 rounded-full">
                    {getTicketTypeLabel(ticket.type)}
                  </span>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border ${statusMeta.className}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClassName}`}
                  />
                  {statusMeta.label}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                {ticket.subject}
              </h1>

              <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-gray-400 font-medium">
                <span>Opened {formatSupportDateTime(ticket.created_at)}</span>
                {ticket.order_id && (
                  <Link
                    href={`/track/${ticket.order_id}`}
                    className="inline-flex items-center gap-1 text-[var(--color-accent)] hover:underline font-bold"
                  >
                    <Package className="w-3.5 h-3.5" />
                    Order #{ticket.order_id.slice(0, 8).toUpperCase()}
                  </Link>
                )}
              </div>
            </div>

            {/* Messages Feed */}
            <div className="flex-grow p-4 sm:p-6 overflow-y-auto bg-[#FCFAF6]/70 space-y-5 max-h-[60vh] min-h-[300px]">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 text-gray-500">
                  <LifeBuoy className="w-8 h-8 text-gray-300 mb-2" />
                  <p className="text-sm font-bold text-gray-700">
                    No messages on this ticket yet
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Send a message below and our team will respond shortly.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isCustomer = msg.sender_role === "customer";

                  return (
                    <div
                      key={msg.id}
                      className={`flex w-full ${
                        isCustomer ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`flex gap-2.5 sm:gap-3 max-w-[88%] sm:max-w-[75%] ${
                          isCustomer ? "flex-row-reverse" : "flex-row"
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-auto ${
                            isCustomer
                              ? "bg-[var(--color-primary)] text-white"
                              : "bg-gray-900 text-white"
                          }`}
                        >
                          {isCustomer ? (
                            <User className="w-4 h-4" />
                          ) : (
                            <Headphones className="w-4 h-4 text-[var(--color-accent)]" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <span
                            className={`block text-[10px] font-black uppercase tracking-wider mb-1 ${
                              isCustomer
                                ? "text-right text-gray-500"
                                : "text-left text-[var(--color-primary)]"
                            }`}
                          >
                            {isCustomer ? "You" : "FEBNIKS Support"}
                          </span>

                          <div
                            className={`p-3.5 sm:p-4 rounded-2xl whitespace-pre-wrap break-words ${
                              isCustomer
                                ? "bg-[var(--color-primary)] text-white rounded-br-sm shadow-sm"
                                : "bg-white text-gray-800 border border-gray-200/80 shadow-xs rounded-bl-sm"
                            }`}
                          >
                            <p className="text-sm font-medium leading-relaxed">
                              {msg.body}
                            </p>
                          </div>

                          <span
                            className={`text-[10px] font-bold text-gray-400 mt-1 block ${
                              isCustomer ? "text-right" : "text-left"
                            }`}
                          >
                            {formatSupportDateTime(msg.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply Area or Closed Banner */}
            {canReply ? (
              <div className="p-4 sm:p-5 bg-white border-t border-gray-100">
                {replyError && (
                  <p className="text-xs font-bold text-red-600 mb-2">
                    {replyError}
                  </p>
                )}
                <form onSubmit={handleSendReply} className="space-y-2">
                  <div className="flex items-end gap-2 sm:gap-3">
                    <textarea
                      value={replyBody}
                      onChange={(e) => {
                        setReplyBody(e.target.value);
                        if (replyError) setReplyError(null);
                      }}
                      maxLength={MAX_SUPPORT_MESSAGE_LENGTH}
                      rows={2}
                      placeholder="Write a reply..."
                      className="flex-grow bg-gray-50 focus:bg-white border border-gray-200 focus:border-[var(--color-primary)] transition-colors rounded-2xl py-3 px-4 text-sm font-medium outline-none resize-none"
                    />
                    <button
                      type="submit"
                      disabled={isSending || !replyBody.trim()}
                      aria-label="Send reply"
                      className="h-12 px-5 bg-[var(--color-primary)] text-white rounded-2xl flex items-center justify-center gap-2 shrink-0 hover:bg-red-700 transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100 shadow-sm font-bold text-sm"
                    >
                      {isSending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span className="hidden sm:inline">Send</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="flex justify-end">
                    <span
                      className={`text-[11px] font-bold ${
                        replyBody.length >= MAX_SUPPORT_MESSAGE_LENGTH
                          ? "text-red-600"
                          : "text-gray-400"
                      }`}
                    >
                      {replyBody.length} / {MAX_SUPPORT_MESSAGE_LENGTH}
                    </span>
                  </div>
                </form>
              </div>
            ) : (
              <div className="p-5 sm:p-6 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-200 text-gray-600 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-black text-gray-900">
                      This ticket is closed
                    </p>
                    <p className="text-xs font-medium text-gray-500">
                      Need more help? You can open a fresh support ticket anytime.
                    </p>
                  </div>
                </div>

                <Link
                  href="/support/new"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--color-primary)] text-white font-bold text-sm hover:bg-red-700 transition-colors shrink-0 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Open a new ticket</span>
                </Link>
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
