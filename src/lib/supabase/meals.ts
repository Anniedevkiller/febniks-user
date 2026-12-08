import { createClient } from "@/lib/supabase/client";

export const FALLBACK_MEAL_IMAGE = "/croaker-dish.jpg";
export const MEAL_IMAGES_BUCKET = "meal-images";

export interface Category {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  is_active: boolean;
}

export interface MealSize {
  id: string;
  meal_id: string;
  name: "single" | "medium" | "large" | "family" | string;
  price: number;
  is_available: boolean;
  sort_order: number;
}

export interface Meal {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  price: number;
  image_url: string | null;
  category_id: string | null;
  is_available: boolean;
  is_featured: boolean;
  categories?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  meal_sizes?: MealSize[] | null;
}

export const MEAL_SELECT_QUERY =
  "id, name, slug, description, price, image_url, category_id, is_available, is_featured, categories(id, name, slug), meal_sizes(id, meal_id, name, price, is_available, sort_order)";

export function formatNaira(amount: number | string | null | undefined): string {
  const numericAmount =
    typeof amount === "string" ? parseFloat(amount) : Number(amount ?? 0);
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(Number.isFinite(numericAmount) ? numericAmount : 0);
}

export function formatSizeLabel(sizeName?: string | null): string {
  if (!sizeName) return "";
  const normalized = sizeName.trim().toLowerCase();
  switch (normalized) {
    case "single":
      return "Single";
    case "medium":
      return "Medium";
    case "large":
      return "Large";
    case "family":
    case "family size":
    case "family_size":
      return "Family size";
    default:
      return sizeName
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
  }
}

export function getAvailableMealSizes(
  mealOrSizes?: Pick<Meal, "meal_sizes"> | MealSize[] | null
): MealSize[] {
  const raw = Array.isArray(mealOrSizes)
    ? mealOrSizes
    : mealOrSizes?.meal_sizes ?? [];

  return raw
    .filter((s) => s && s.is_available !== false)
    .map((s) => ({
      ...s,
      price: Number(s.price ?? 0),
      sort_order: Number(s.sort_order ?? 0),
    }))
    .sort((a, b) => a.sort_order - b.sort_order || a.price - b.price);
}

export function getMealDisplayPrice(
  meal: Pick<Meal, "price" | "meal_sizes">
): {
  amount: number;
  hasSizes: boolean;
  sizes: MealSize[];
} {
  const sizes = getAvailableMealSizes(meal.meal_sizes);
  if (sizes.length > 0) {
    const minPrice = Math.min(...sizes.map((s) => Number(s.price || 0)));
    return { amount: minPrice, hasSizes: true, sizes };
  }
  return { amount: Number(meal.price || 0), hasSizes: false, sizes: [] };
}

export function normalizeMeal(raw: any): Meal {
  return {
    ...raw,
    price: Number(raw?.price ?? 0),
    meal_sizes: getAvailableMealSizes(raw?.meal_sizes),
  };
}

export function getMealImageUrl(imageUrl?: string | null): string {
  if (!imageUrl || typeof imageUrl !== "string" || imageUrl.trim() === "") {
    return FALLBACK_MEAL_IMAGE;
  }
  const trimmed = imageUrl.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    const cleanPath = trimmed.replace(/^meal-images\//, "");
    return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${MEAL_IMAGES_BUCKET}/${cleanPath}`;
  }
  return FALLBACK_MEAL_IMAGE;
}

export function getCategoryIcon(slugOrName: string): string {
  const key = slugOrName.toLowerCase();
  if (key.includes("main") || key.includes("dish")) return "🍛";
  if (key.includes("fish")) return "🐟";
  if (key.includes("grill")) return "🔥";
  if (key.includes("pepper") || key.includes("soup")) return "🥣";
  if (key.includes("fried")) return "🍤";
  if (key.includes("side")) return "🍌";
  if (key.includes("drink") || key.includes("organic") || key.includes("juice"))
    return "🥤";
  if (key.includes("special")) return "⭐";
  return "🍽️";
}

export async function fetchActiveCategories(): Promise<Category[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, sort_order, is_active")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function fetchFeaturedMeals(limit = 4): Promise<Meal[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("meals")
    .select(MEAL_SELECT_QUERY)
    .eq("is_available", true)
    .eq("is_featured", true)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeMeal);
}

export async function fetchAvailableMeals(): Promise<Meal[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("meals")
    .select(MEAL_SELECT_QUERY)
    .eq("is_available", true)
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeMeal);
}

export async function fetchMealBySlug(slugOrId: string): Promise<Meal | null> {
  const supabase = createClient();
  const { data: bySlug, error: slugErr } = await supabase
    .from("meals")
    .select(MEAL_SELECT_QUERY)
    .eq("is_available", true)
    .eq("slug", slugOrId)
    .maybeSingle();

  if (slugErr) {
    throw new Error(slugErr.message);
  }
  if (bySlug) {
    return normalizeMeal(bySlug);
  }

  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      slugOrId
    );
  if (isUuid) {
    const { data: byId, error: idErr } = await supabase
      .from("meals")
      .select(MEAL_SELECT_QUERY)
      .eq("is_available", true)
      .eq("id", slugOrId)
      .maybeSingle();

    if (idErr) {
      throw new Error(idErr.message);
    }
    return byId ? normalizeMeal(byId) : null;
  }

  return null;
}
