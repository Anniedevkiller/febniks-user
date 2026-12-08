"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { useAuth } from "@/context/AuthContext";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  SupportTicket,
  formatSupportRelativeTime,
  getTicketStatusMeta,
  getTicketTypeLabel,
} from "@/lib/supabase/support";
import {
  ArrowLeft,
  Plus,
  LifeBuoy,
  MessageSquare,
  Clock,
  AlertCircle,
  RefreshCw,
  ChevronRight,
  Package,
} from "lucide-react";

export default function SupportTicketsPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    if (authLoading) return;

    if (!isAuthenticated || !user?.id) {
      router.replace("/login?next=/support");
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
      const { data: ticketRows, error: ticketError } = await supabase
        .from("support_tickets")
        .select(
          "id, ticket_number, user_id, order_id, subject, type, priority, status, created_at"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (ticketError) {
        throw new Error(ticketError.message);
      }

      const rawTickets = (ticketRows as SupportTicket[]) ?? [];
      if (rawTickets.length === 0) {
        setTickets([]);
        return;
      }

      const ticketIds = rawTickets.map((t) => t.id);
      const { data: messageRows } = await supabase
        .from("support_messages")
        .select("ticket_id, created_at")
        .in("ticket_id", ticketIds)
        .order("created_at", { ascending: false });

      const latestByTicket = new Map<string, string>();
      if (messageRows) {
        for (const msg of messageRows as {
          ticket_id: string;
          created_at: string;
        }[]) {
          if (!latestByTicket.has(msg.ticket_id)) {
            latestByTicket.set(msg.ticket_id, msg.created_at);
          }
        }
      }

      const enriched = rawTickets
        .map((ticket) => ({
          ...ticket,
          last_activity:
            latestByTicket.get(ticket.id) || ticket.created_at,
        }))
        .sort((a, b) => {
          const timeA = new Date(a.last_activity || a.created_at).getTime();
          const timeB = new Date(b.last_activity || b.created_at).getTime();
          return timeB - timeA;
        });

      setTickets(enriched);
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Could not load your support tickets."
      );
      setTickets([]);
    } finally {
      setIsLoading(false);
    }
  }, [authLoading, isAuthenticated, user?.id, router]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  return (
    <div className="min-h-screen bg-[#FCFAF6] flex flex-col font-sans text-gray-900">
      <Header />

      <main className="flex-grow container mx-auto px-4 max-w-4xl py-8 md:py-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            href="/home"
            className="inline-flex items-center text-sm font-bold text-gray-600 hover:text-[var(--color-primary)] transition-colors bg-white px-4 py-2 rounded-full shadow-2xs border border-gray-200"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Link>

          <Link
            href="/support/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--color-primary)] text-white font-black text-sm hover:bg-red-700 transition-all shadow-md shadow-red-900/15 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>New ticket</span>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-[var(--color-primary)] bg-red-50 px-3 py-1 rounded-full mb-2">
              <LifeBuoy className="w-3.5 h-3.5" /> Customer Support
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-gray-900 tracking-tight">
              My Support Tickets
            </h1>
            <p className="text-sm sm:text-base text-gray-500 font-medium mt-1">
              Track your conversations with the FEBNIKS support team or open a new request.
            </p>
          </div>
        </div>

        {isLoading || authLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="bg-white p-5 sm:p-6 rounded-3xl border border-gray-100 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="h-5 w-28 rounded-md animate-shimmer" />
                  <div className="h-6 w-20 rounded-full animate-shimmer" />
                </div>
                <div className="h-6 w-3/4 rounded-md animate-shimmer" />
                <div className="h-4 w-40 rounded-md animate-shimmer" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="bg-white rounded-3xl p-8 sm:p-10 border border-red-100 text-center max-w-lg mx-auto shadow-xs">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
            <h2 className="text-xl font-black text-gray-900 mb-2">
              Unable to load support tickets
            </h2>
            <p className="text-sm text-gray-500 mb-6">{errorMessage}</p>
            <button
              type="button"
              onClick={loadTickets}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--color-primary)] text-white font-bold text-sm hover:bg-red-700 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        ) : tickets.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 sm:p-12 border border-gray-100 text-center max-w-lg mx-auto shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-red-50 text-[var(--color-primary)] flex items-center justify-center mx-auto mb-4">
              <MessageSquare className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-black text-gray-900 mb-2">
              No support tickets yet
            </h2>
            <p className="text-sm text-gray-500 font-medium mb-8">
              Need help with an order, payment, or delivery? Open a ticket and our support team will reply right here.
            </p>
            <Link
              href="/support/new"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[var(--color-primary)] text-white font-bold text-sm hover:bg-red-700 transition-all shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>New ticket</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {tickets.map((ticket) => {
              const statusMeta = getTicketStatusMeta(ticket.status);
              const activityText = formatSupportRelativeTime(
                ticket.last_activity || ticket.created_at
              );

              return (
                <Link
                  key={ticket.id}
                  href={`/support/${ticket.id}`}
                  className="block bg-white p-5 sm:p-6 rounded-3xl border border-gray-100 hover:border-gray-300 hover:shadow-lg hover:shadow-black/5 transition-all group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black tracking-wider uppercase text-gray-900 bg-gray-100 px-3 py-1 rounded-full">
                        {ticket.ticket_number || `#${ticket.id.slice(0, 8).toUpperCase()}`}
                      </span>
                      <span className="text-xs font-bold text-gray-600 bg-[#FCFAF6] border border-gray-200 px-2.5 py-1 rounded-full">
                        {getTicketTypeLabel(ticket.type)}
                      </span>
                      {ticket.order_id && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 bg-gray-50 px-2.5 py-1 rounded-full border border-gray-100">
                          <Package className="w-3 h-3 text-[var(--color-primary)]" />
                          Order #{ticket.order_id.slice(0, 8).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full text-xs font-black border ${statusMeta.className}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClassName}`}
                      />
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl font-black text-gray-900 group-hover:text-[var(--color-primary)] transition-colors truncate">
                        {ticket.subject}
                      </h2>
                      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-gray-500 mt-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>Last activity: {activityText || "Just now"}</span>
                      </div>
                    </div>

                    <div className="w-9 h-9 rounded-full bg-gray-50 group-hover:bg-red-50 flex items-center justify-center shrink-0 transition-colors">
                      <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-[var(--color-primary)]" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
