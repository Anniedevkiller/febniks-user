"use client";
import React, { createContext, useContext, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

export interface CartItem {
  /** Composite cart line key: `${mealId}::${sizeId || "default"}` */
  id: string;
  mealId: string;
  sizeId?: string | null;
  sizeName?: string | null;
  name: string;
  price: number;
  quantity: number;
  image: string;
  description?: string;
}

export type AddToCartInput = {
  id?: string;
  mealId?: string;
  sizeId?: string | null;
  sizeName?: string | null;
  name: string;
  price: number;
  image: string;
  description?: string;
};

interface FlyingItem {
  id: number;
  image: string;
  startX: number;
  startY: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (item: AddToCartInput, quantity?: number) => void;
  removeFromCart: (lineId: string) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  clearCart: () => void;
  subtotal: number;
  totalItemsCount: number;
  triggerFlyToCart: (image: string, startX: number, startY: number) => void;
}

export function buildCartLineId(mealId: string, sizeId?: string | null): string {
  return sizeId ? `${mealId}::${sizeId}` : `${mealId}::default`;
}

function normalizePersistedCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => entry && typeof entry === "object")
    .map((entry: any) => {
      const mealId = String(entry.mealId || (typeof entry.id === "string" ? entry.id.split("::")[0] : ""));
      const sizeId = entry.sizeId ? String(entry.sizeId) : null;
      const lineId = buildCartLineId(mealId, sizeId);
      return {
        id: lineId,
        mealId,
        sizeId,
        sizeName: entry.sizeName ? String(entry.sizeName) : null,
        name: String(entry.name || "Meal"),
        price: Number(entry.price || 0),
        quantity: Math.max(1, Number(entry.quantity || 1)),
        image: String(entry.image || ""),
        description: entry.description ? String(entry.description) : undefined,
      };
    })
    .filter((item) => item.mealId.length > 0);
}

const CartContext = createContext<CartContextType>({
  items: [],
  addToCart: () => {},
  removeFromCart: () => {},
  updateQuantity: () => {},
  clearCart: () => {},
  subtotal: 0,
  totalItemsCount: 0,
  triggerFlyToCart: () => {},
});

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isClient, setIsClient] = useState(false);
  const [flyingItems, setFlyingItems] = useState<FlyingItem[]>([]);
  const [cartPos, setCartPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setIsClient(true);
    const savedCart = localStorage.getItem("febniks_cart");
    if (savedCart) {
      try {
        const parsed = JSON.parse(savedCart);
        setItems(normalizePersistedCart(parsed));
      } catch {
        console.error("Failed to parse cart session");
      }
    }
  }, []);

  useEffect(() => {
    if (isClient) {
      localStorage.setItem("febniks_cart", JSON.stringify(items));
    }
  }, [items, isClient]);

  // Track the cart icon coordinates
  useEffect(() => {
    if (!isClient) return;

    const updateCartPos = () => {
      const cartEl =
        document.getElementById("cart-icon-header") ||
        document.getElementById("cart-icon-mobile");
      if (cartEl) {
        const rect = cartEl.getBoundingClientRect();
        setCartPos({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
      }
    };

    updateCartPos();
    window.addEventListener("resize", updateCartPos);
    window.addEventListener("scroll", updateCartPos);

    const interval = setInterval(updateCartPos, 1000);

    return () => {
      window.removeEventListener("resize", updateCartPos);
      window.removeEventListener("scroll", updateCartPos);
      clearInterval(interval);
    };
  }, [isClient, flyingItems]);

  const addToCart = (newItem: AddToCartInput, quantity = 1) => {
    const mealId = String(newItem.mealId || newItem.id || "");
    if (!mealId) return;
    const sizeId = newItem.sizeId || null;
    const sizeName = newItem.sizeName || null;
    const lineId = buildCartLineId(mealId, sizeId);

    setItems((prevItems) => {
      const existingItem = prevItems.find((item) => item.id === lineId);
      if (existingItem) {
        return prevItems.map((item) =>
          item.id === lineId
            ? {
                ...item,
                price: Number(newItem.price || item.price),
                sizeName: sizeName ?? item.sizeName,
                quantity: item.quantity + quantity,
              }
            : item
        );
      }
      return [
        ...prevItems,
        {
          id: lineId,
          mealId,
          sizeId,
          sizeName,
          name: newItem.name,
          price: Number(newItem.price || 0),
          quantity,
          image: newItem.image,
          description: newItem.description,
        },
      ];
    });
  };

  const removeFromCart = (lineId: string) => {
    setItems((prevItems) => prevItems.filter((item) => item.id !== lineId));
  };

  const updateQuantity = (lineId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(lineId);
      return;
    }
    setItems((prevItems) =>
      prevItems.map((item) =>
        item.id === lineId ? { ...item, quantity } : item
      )
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const triggerFlyToCart = (image: string, startX: number, startY: number) => {
    setFlyingItems((prev) => [
      ...prev,
      { id: Date.now() + Math.random(), image, startX, startY },
    ]);
  };

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.price || 0) * item.quantity,
    0
  );
  const totalItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        subtotal,
        totalItemsCount,
        triggerFlyToCart,
      }}
    >
      {isClient ? (
        <>
          {children}

          {/* Flying clones container */}
          <div className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden">
            <AnimatePresence>
              {flyingItems.map((item) => {
                const peakY = Math.min(item.startY, cartPos.y) - 120;
                return (
                  <motion.div
                    key={item.id}
                    initial={{
                      x: item.startX - 24,
                      y: item.startY - 24,
                      scale: 0.8,
                      opacity: 1,
                    }}
                    animate={{
                      x: cartPos.x - 16,
                      y: [item.startY - 24, peakY, cartPos.y - 16],
                      scale: [0.8, 1.1, 0.15],
                      opacity: [1, 1, 0.8],
                    }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: 0.75,
                      ease: [0.25, 1, 0.5, 1],
                    }}
                    onAnimationComplete={() => {
                      setFlyingItems((prev) =>
                        prev.filter((f) => f.id !== item.id)
                      );
                    }}
                    className="fixed w-12 h-12 rounded-full overflow-hidden border-2 border-[var(--color-primary)] bg-white shadow-xl flex items-center justify-center"
                  >
                    <img
                      src={item.image}
                      alt="flying food"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </>
      ) : null}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
