import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { formatSizeLabel } from "@/lib/supabase/meals";

const SERVICE_CHARGE_NGN = 1500;

const checkoutItemSchema = z.object({
  mealId: z.string().trim().min(1, "Meal ID is required."),
  sizeId: z.string().trim().nullable().optional(),
  quantity: z.number().int().min(1).max(99),
});

const checkoutRequestSchema = z.object({
  items: z
    .array(checkoutItemSchema)
    .min(1, "Your cart is empty.")
    .max(50, "Too many line items in a single order."),
  customerName: z.string().trim().min(2, "Please enter your full name.").max(120),
  phone: z.string().trim().min(5, "Please enter a valid phone number.").max(40),
  tableOrAddress: z
    .string()
    .trim()
    .min(1, "Please enter your table number or delivery address.")
    .max(250),
  paymentMethod: z.enum(["paystack", "cash"]).default("paystack"),
});

interface DbMealRow {
  id: string;
  name: string;
  price: number;
  is_available: boolean;
}

interface DbMealSizeRow {
  id: string;
  meal_id: string;
  name: string;
  price: number;
  is_available: boolean;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in before placing an order." },
        { status: 401 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const parsed = checkoutRequestSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid checkout details.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    // Deduplicate identical mealId + sizeId lines
    const mergedMap = new Map<
      string,
      { mealId: string; sizeId: string | null; quantity: number }
    >();
    for (const rawItem of parsed.data.items) {
      const cleanSizeId = rawItem.sizeId?.trim() || null;
      const key = `${rawItem.mealId}::${cleanSizeId || "default"}`;
      const existing = mergedMap.get(key);
      if (existing) {
        existing.quantity = Math.min(99, existing.quantity + rawItem.quantity);
      } else {
        mergedMap.set(key, {
          mealId: rawItem.mealId,
          sizeId: cleanSizeId,
          quantity: rawItem.quantity,
        });
      }
    }

    const requestedItems = Array.from(mergedMap.values());
    const mealIds = Array.from(new Set(requestedItems.map((i) => i.mealId)));

    const [mealsRes, sizesRes] = await Promise.all([
      supabase
        .from("meals")
        .select("id, name, price, is_available")
        .in("id", mealIds),
      supabase
        .from("meal_sizes")
        .select("id, meal_id, name, price, is_available")
        .in("meal_id", mealIds),
    ]);

    if (mealsRes.error) {
      return NextResponse.json(
        { error: `Could not verify menu items: ${mealsRes.error.message}` },
        { status: 500 }
      );
    }

    if (sizesRes.error) {
      return NextResponse.json(
        { error: `Could not verify meal sizes: ${sizesRes.error.message}` },
        { status: 500 }
      );
    }

    const mealById = new Map<string, DbMealRow>();
    for (const m of (mealsRes.data as DbMealRow[]) ?? []) {
      mealById.set(m.id, m);
    }

    const sizesByMealId = new Map<string, DbMealSizeRow[]>();
    for (const s of (sizesRes.data as DbMealSizeRow[]) ?? []) {
      const list = sizesByMealId.get(s.meal_id) ?? [];
      list.push(s);
      sizesByMealId.set(s.meal_id, list);
    }

    const verifiedItems: {
      meal_id: string;
      meal_name: string;
      unit_price: number;
      quantity: number;
      size_id: string | null;
      size_name: string | null;
    }[] = [];

    for (const reqItem of requestedItems) {
      const meal = mealById.get(reqItem.mealId);
      if (!meal || meal.is_available !== true) {
        return NextResponse.json(
          {
            error: meal
              ? `${meal.name} is currently unavailable.`
              : "One or more selected meals are unavailable.",
          },
          { status: 400 }
        );
      }

      const mealSizes = sizesByMealId.get(meal.id) ?? [];
      const availableSizes = mealSizes.filter((s) => s.is_available === true);

      if (reqItem.sizeId) {
        const matchedSize = mealSizes.find((s) => s.id === reqItem.sizeId);
        if (!matchedSize || matchedSize.meal_id !== meal.id) {
          return NextResponse.json(
            {
              error: `Selected size does not belong to ${meal.name}.`,
            },
            { status: 400 }
          );
        }
        if (matchedSize.is_available !== true) {
          return NextResponse.json(
            {
              error: `${formatSizeLabel(matchedSize.name)} size for ${meal.name} is currently unavailable.`,
            },
            { status: 400 }
          );
        }

        const unitPrice = Number(matchedSize.price);
        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
          return NextResponse.json(
            { error: `Invalid price configured for ${meal.name}.` },
            { status: 400 }
          );
        }

        verifiedItems.push({
          meal_id: meal.id,
          meal_name: meal.name,
          unit_price: unitPrice,
          quantity: reqItem.quantity,
          size_id: matchedSize.id,
          size_name: formatSizeLabel(matchedSize.name),
        });
      } else {
        if (availableSizes.length > 0) {
          return NextResponse.json(
            {
              error: `Please select a size for ${meal.name} before checking out.`,
            },
            { status: 400 }
          );
        }

        const unitPrice = Number(meal.price);
        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
          return NextResponse.json(
            { error: `Invalid price configured for ${meal.name}.` },
            { status: 400 }
          );
        }

        verifiedItems.push({
          meal_id: meal.id,
          meal_name: meal.name,
          unit_price: unitPrice,
          quantity: reqItem.quantity,
          size_id: null,
          size_name: null,
        });
      }
    }

    const subtotal = verifiedItems.reduce(
      (sum, item) => sum + item.unit_price * item.quantity,
      0
    );
    const totalAmount = subtotal + SERVICE_CHARGE_NGN;

    // Insert order with graceful fallback if optional metadata columns differ
    const fullOrderPayload = {
      user_id: user.id,
      status: "pending",
      total_amount: totalAmount,
      customer_name: parsed.data.customerName,
      customer_phone: parsed.data.phone,
      delivery_address: parsed.data.tableOrAddress,
      payment_method: parsed.data.paymentMethod,
    };

    let orderInsert = await supabase
      .from("orders")
      .insert(fullOrderPayload)
      .select("id")
      .single();

    if (
      orderInsert.error &&
      (orderInsert.error.code === "PGRST204" ||
        orderInsert.error.code === "42703" ||
        orderInsert.error.message.toLowerCase().includes("column"))
    ) {
      orderInsert = await supabase
        .from("orders")
        .insert({
          user_id: user.id,
          status: "pending",
          total_amount: totalAmount,
        })
        .select("id")
        .single();

      if (
        orderInsert.error &&
        orderInsert.error.message.toLowerCase().includes("total_amount")
      ) {
        orderInsert = await supabase
          .from("orders")
          .insert({
            user_id: user.id,
            status: "pending",
            total: totalAmount,
          })
          .select("id")
          .single();
      }
    }

    if (orderInsert.error || !orderInsert.data) {
      return NextResponse.json(
        {
          error:
            orderInsert.error?.message || "Failed to create your order.",
        },
        { status: 400 }
      );
    }

    const orderId = orderInsert.data.id;

    const orderItemsPayload = verifiedItems.map((item) => ({
      order_id: orderId,
      meal_id: item.meal_id,
      meal_name: item.meal_name,
      unit_price: item.unit_price,
      quantity: item.quantity,
      size_id: item.size_id,
      size_name: item.size_name,
    }));

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(orderItemsPayload);

    if (itemsError) {
      // Best-effort cleanup of empty order header if items fail
      await supabase.from("orders").delete().eq("id", orderId);
      return NextResponse.json(
        { error: `Failed to save order items: ${itemsError.message}` },
        { status: 400 }
      );
    }

    return NextResponse.json({
      orderId,
      subtotal,
      serviceCharge: SERVICE_CHARGE_NGN,
      totalAmount,
      items: verifiedItems,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Unexpected checkout server error." },
      { status: 500 }
    );
  }
}
