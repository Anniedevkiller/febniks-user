"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { useAuth } from "@/context/AuthContext";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { formatNaira } from "@/lib/supabase/meals";
import {
  CustomerOrderOption,
  MAX_SUPPORT_MESSAGE_LENGTH,
  SUPPORT_TICKET_TYPES,
  SupportTicketType,
  createTicketSchema,
  generateFallbackTicketNumber,
} from "@/lib/supabase/support";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  LifeBuoy,
  Send,
  AlertCircle,
  Loader2,
  Package,
} from "lucide-react";

function NewSupportTicketContent() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedOrderId = searchParams.get("orderId") || "";

  const [subject, setSubject] = useState("");
  const [type, setType] = useState<SupportTicketType>(
    preselectedOrderId ? "order_issue" : "general"
  );
  const [selectedOrderId, setSelectedOrderId] = useState(preselectedOrderId);
  const [message, setMessage] = useState("");

  const [orders, setOrders] = useState<CustomerOrderOption[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<{
    subject?: string;
    type?: string;
    order_id?: string;
    message?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (preselectedOrderId) {
      setSelectedOrderId(preselectedOrderId);
      setType((prev) => (prev === "general" ? "order_issue" : prev));
    }
  }, [preselectedOrderId]);

  const loadMyOrders = useCallback(async () => {
    if (authLoading) return;

    if (!isAuthenticated || !user?.id) {
      const nextUrl = preselectedOrderId
        ? `/support/new?orderId=${encodeURIComponent(preselectedOrderId)}`
        : "/support/new";
      router.replace(`/login?next=${encodeURIComponent(nextUrl)}`);
      return;
    }

    if (!isSupabaseConfigured()) {
      setOrdersError("Support service is not configured right now.");
      setIsLoadingOrders(false);
      return;
    }

    setIsLoadingOrders(true);
    setOrdersError(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) {
        throw new Error(error.message);
      }

      setOrders((data as unknown as CustomerOrderOption[]) ?? []);
    } catch (err: any) {
      setOrdersError(err?.message || "Could not load your orders.");
    } finally {
      setIsLoadingOrders(false);
    }
  }, [authLoading, isAuthenticated, user?.id, preselectedOrderId, router]);

  useEffect(() => {
    loadMyOrders();
  }, [loadMyOrders]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const parsed = createTicketSchema.safeParse({
      subject,
      type,
      order_id: selectedOrderId,
      message,
    });

    if (!parsed.success) {
      const flattened = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        subject: flattened.subject?.[0],
        type: flattened.type?.[0],
        order_id: flattened.order_id?.[0],
        message: flattened.message?.[0],
      });
      return;
    }

    if (!isSupabaseConfigured()) {
      setSubmitError("Support service is unavailable right now.");
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const {
        data: { user: sbUser },
      } = await supabase.auth.getUser();

      if (!sbUser) {
        router.replace("/login?next=/support/new");
        return;
      }

      const linkedOrder = parsed.data.order_id?.trim() || null;

      // Never set priority or status from the form — let DB defaults / RLS apply
      const baseInsertPayload = {
        user_id: sbUser.id,
        order_id: linkedOrder,
        subject: parsed.data.subject,
        type: parsed.data.type,
      };

      let { data: createdTicket, error: ticketError } = await supabase
        .from("support_tickets")
        .insert(baseInsertPayload)
        .select("id")
        .single();

      // If ticket_number has no SQL default/trigger yet, retry once with a generated number
      if (
        ticketError &&
        (ticketError.code === "23502" ||
          ticketError.message.toLowerCase().includes("ticket_number"))
      ) {
        const retry = await supabase
          .from("support_tickets")
          .insert({
            ...baseInsertPayload,
            ticket_number: generateFallbackTicketNumber(),
          })
          .select("id")
          .single();

        createdTicket = retry.data;
        ticketError = retry.error;
      }

      if (ticketError || !createdTicket) {
        throw new Error(
          ticketError?.message || "Failed to create your support ticket."
        );
      }

      const { error: msgError } = await supabase
        .from("support_messages")
        .insert({
          ticket_id: createdTicket.id,
          sender_id: sbUser.id,
          sender_role: "customer",
          body: parsed.data.message,
        });

      if (msgError) {
        throw new Error(
          `Ticket created, but the first message could not be saved: ${msgError.message}`
        );
      }

      toast.success("Support ticket created!");
      router.push(`/support/${createdTicket.id}`);
    } catch (err: any) {
      const msg =
        err?.message || "Something went wrong while creating your ticket.";
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const preselectedMatchesList =
    !preselectedOrderId ||
    orders.some((order) => order.id === preselectedOrderId);

  return (
    <main className="flex-grow container mx-auto px-4 max-w-2xl py-8 md:py-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-6">
        <Link
          href="/support"
          className="inline-flex items-center text-sm font-bold text-gray-600 hover:text-[var(--color-primary)] transition-colors bg-white px-4 py-2 rounded-full shadow-2xs border border-gray-200"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Support Tickets
        </Link>
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-10">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-[var(--color-primary)] bg-red-50 px-3 py-1 rounded-full mb-3">
            <LifeBuoy className="w-3.5 h-3.5" /> New Support Request
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
            Open a Support Ticket
          </h1>
          <p className="text-sm text-gray-500 font-medium mt-1">
            Tell us what happened and our team will respond directly in your ticket thread.
          </p>
        </div>

        {submitError && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <div className="space-y-2">
            <label
              htmlFor="support-subject"
              className="block text-sm font-bold text-gray-800"
            >
              Subject
            </label>
            <input
              id="support-subject"
              type="text"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                if (fieldErrors.subject) {
                  setFieldErrors((prev) => ({ ...prev, subject: undefined }));
                }
              }}
              maxLength={160}
              placeholder="e.g. Missing item in my grilled croaker order"
              className="w-full px-4 py-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all font-medium text-sm sm:text-base"
            />
            {fieldErrors.subject && (
              <p className="text-xs font-bold text-red-600">
                {fieldErrors.subject}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label
                htmlFor="support-type"
                className="block text-sm font-bold text-gray-800"
              >
                Category
              </label>
              <select
                id="support-type"
                value={type}
                onChange={(e) => {
                  setType(e.target.value as SupportTicketType);
                  if (fieldErrors.type) {
                    setFieldErrors((prev) => ({ ...prev, type: undefined }));
                  }
                }}
                className="w-full px-4 py-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all font-semibold text-sm sm:text-base"
              >
                {SUPPORT_TICKET_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {fieldErrors.type && (
                <p className="text-xs font-bold text-red-600">
                  {fieldErrors.type}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="support-order"
                className="block text-sm font-bold text-gray-800"
              >
                Related Order{" "}
                <span className="text-gray-400 font-medium">(Optional)</span>
              </label>

              {isLoadingOrders ? (
                <div className="h-[50px] w-full rounded-xl animate-shimmer" />
              ) : (
                <select
                  id="support-order"
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  className="w-full px-4 py-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all font-semibold text-sm sm:text-base"
                >
                  <option value="">No order linked</option>
                  {!preselectedMatchesList && preselectedOrderId && (
                    <option value={preselectedOrderId}>
                      Order #{preselectedOrderId.slice(0, 8).toUpperCase()}
                    </option>
                  )}
                  {orders.map((order) => {
                    const amount = Number(
                      order.total_amount ?? order.total ?? 0
                    );
                    const dateStr = order.created_at
                      ? new Date(order.created_at).toLocaleDateString("en-NG", {
                          month: "short",
                          day: "numeric",
                        })
                      : "";
                    return (
                      <option key={order.id} value={order.id}>
                        #{order.id.slice(0, 8).toUpperCase()}
                        {amount > 0 ? ` • ${formatNaira(amount)}` : ""}
                        {dateStr ? ` • ${dateStr}` : ""}
                      </option>
                    );
                  })}
                </select>
              )}

              {ordersError && (
                <p className="text-xs font-medium text-amber-700 flex items-center gap-1">
                  <Package className="w-3.5 h-3.5 shrink-0" />
                  Could not fetch orders, but you can still submit this ticket.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="support-message"
                className="block text-sm font-bold text-gray-800"
              >
                Message
              </label>
              <span
                className={`text-xs font-bold ${
                  message.length >= MAX_SUPPORT_MESSAGE_LENGTH
                    ? "text-red-600"
                    : "text-gray-400"
                }`}
              >
                {message.length} / {MAX_SUPPORT_MESSAGE_LENGTH}
              </span>
            </div>
            <textarea
              id="support-message"
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (fieldErrors.message) {
                  setFieldErrors((prev) => ({ ...prev, message: undefined }));
                }
              }}
              maxLength={MAX_SUPPORT_MESSAGE_LENGTH}
              rows={5}
              placeholder="Share details so we can help you quickly..."
              className="w-full px-4 py-3.5 rounded-2xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all font-medium text-sm sm:text-base resize-y"
            />
            {fieldErrors.message && (
              <p className="text-xs font-bold text-red-600">
                {fieldErrors.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || authLoading}
            className="w-full py-4 px-6 rounded-xl bg-[var(--color-primary)] text-white font-black text-base flex items-center justify-center gap-2.5 hover:bg-red-700 transition-all shadow-lg shadow-red-900/20 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Submitting ticket...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>Submit Support Ticket</span>
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function NewSupportTicketPage() {
  return (
    <div className="min-h-screen bg-[#FCFAF6] flex flex-col font-sans text-gray-900">
      <Header />
      <Suspense
        fallback={
          <main className="flex-grow container mx-auto px-4 max-w-2xl py-8 md:py-12">
            <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-10 space-y-5">
              <div className="h-8 w-48 rounded-md animate-shimmer" />
              <div className="h-12 w-full rounded-xl animate-shimmer" />
              <div className="h-12 w-full rounded-xl animate-shimmer" />
              <div className="h-32 w-full rounded-2xl animate-shimmer" />
            </div>
          </main>
        }
      >
        <NewSupportTicketContent />
      </Suspense>
      <Footer />
    </div>
  );
}
