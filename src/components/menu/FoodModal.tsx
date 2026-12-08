"use client";
import { X, Minus, Plus, ShoppingBag, Check } from "lucide-react";
import Image from "next/image";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  FALLBACK_MEAL_IMAGE,
  formatNaira,
  formatSizeLabel,
  getAvailableMealSizes,
  getMealImageUrl,
  MealSize,
} from "@/lib/supabase/meals";

export interface FoodItem {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  sizes?: MealSize[] | null;
  sizeId?: string | null;
  sizeName?: string | null;
}

interface FoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: FoodItem | null;
  onAdd: (item: FoodItem, quantity: number, event?: React.MouseEvent) => void;
}

const MotionImage = motion(Image);

export function FoodModal({ isOpen, onClose, item, onAdd }: FoodModalProps) {
  const availableSizes = getAvailableMealSizes(item?.sizes);
  const [selectedSizeId, setSelectedSizeId] = useState<string | null>(
    availableSizes[0]?.id ?? null
  );
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [imgSrc, setImgSrc] = useState<string>(getMealImageUrl(item?.image));

  useEffect(() => {
    if (isOpen && item) {
      const nextSizes = getAvailableMealSizes(item.sizes);
      setQuantity(1);
      setIsAdding(false);
      setSelectedSizeId(nextSizes[0]?.id ?? null);
      setImgSrc(getMealImageUrl(item.image));
    }
  }, [isOpen, item]);

  if (!item) return null;

  const selectedSize =
    availableSizes.find((s) => s.id === selectedSizeId) ??
    availableSizes[0] ??
    null;
  const unitPrice = selectedSize
    ? Number(selectedSize.price)
    : Number(item.price || 0);
  const totalPrice = unitPrice * quantity;

  const handleAdd = (e: React.MouseEvent) => {
    setIsAdding(true);
    setTimeout(() => {
      const configuredItem: FoodItem = {
        ...item,
        image: imgSrc,
        price: unitPrice,
        sizeId: selectedSize?.id ?? null,
        sizeName: selectedSize ? formatSizeLabel(selectedSize.name) : null,
      };
      onAdd(configuredItem, quantity, e);
      onClose();
    }, 300);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
      aria-modal="true"
      role="dialog"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-gray-900/60 backdrop-blur-[4px]"
        onClick={onClose}
      />

      <motion.div
        initial={{ scale: 0.93, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.93, opacity: 0, y: 20 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="relative bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row max-h-[90vh] md:max-h-[85vh] overflow-y-auto z-10"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dish preview"
          className="absolute top-4 right-4 z-20 bg-white/80 backdrop-blur-[2px] p-2 rounded-full hover:bg-white transition-colors shadow-sm"
        >
          <X className="w-5 h-5 text-gray-800" />
        </button>

        <div className="relative w-full md:w-1/2 h-64 md:h-auto bg-gray-100 min-h-[220px] overflow-hidden shrink-0">
          <MotionImage
            src={imgSrc}
            alt={item.name}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover"
            layoutId={`food-image-${item.id}`}
            priority
            onError={() => {
              if (imgSrc !== FALLBACK_MEAL_IMAGE) {
                setImgSrc(FALLBACK_MEAL_IMAGE);
              }
            }}
          />
        </div>

        <div className="p-6 md:p-8 flex flex-col w-full md:w-1/2">
          <div className="mb-2">
            <span className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase bg-red-50 px-2.5 py-1 rounded-full">
              {item.category || "Signature"}
            </span>
          </div>
          <h2 className="text-2xl font-black text-gray-900 mt-2 mb-2 leading-tight">
            {item.name}
          </h2>
          <p className="text-3xl font-black text-[var(--color-primary)] mb-4">
            {formatNaira(totalPrice)}
          </p>

          <div className="w-12 h-1 bg-gray-100 rounded-full mb-4" />

          <p className="text-gray-600 mb-6 leading-relaxed text-sm font-medium">
            {item.description || "Freshly prepared farm-to-table fish meal."}
          </p>

          {availableSizes.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-black uppercase text-gray-400 tracking-wider">
                  Choose Size
                </h4>
                {selectedSize && (
                  <span className="text-xs font-bold text-[var(--color-primary)]">
                    {formatSizeLabel(selectedSize.name)}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {availableSizes.map((size) => {
                  const isSelected = selectedSize?.id === size.id;
                  return (
                    <button
                      type="button"
                      key={size.id}
                      onClick={() => setSelectedSizeId(size.id)}
                      className={`p-3 rounded-2xl border text-left transition-all active:scale-95 ${
                        isSelected
                          ? "border-[var(--color-primary)] bg-red-50/70 text-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/15 shadow-2xs"
                          : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50 text-gray-800"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black">
                          {formatSizeLabel(size.name)}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </div>
                      <span
                        className={`block text-xs font-bold mt-1 ${
                          isSelected ? "text-[var(--color-primary)]" : "text-gray-500"
                        }`}
                      >
                        {formatNaira(size.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-auto pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between mb-6">
              <span className="font-semibold text-gray-700">Quantity</span>
              <div className="flex items-center bg-gray-100 rounded-full p-1">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-10 h-10 flex items-center justify-center bg-white rounded-full text-gray-600 hover:text-gray-900 shadow-sm transition-transform active:scale-90"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center font-bold text-lg">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  className="w-10 h-10 flex items-center justify-center bg-white rounded-full text-gray-600 hover:text-gray-900 shadow-sm transition-transform active:scale-90"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={isAdding}
              className={`w-full py-4 rounded-xl flex items-center justify-center gap-2 font-bold text-lg transition-all duration-300 ${
                isAdding
                  ? "bg-green-500 text-white scale-[1.02]"
                  : "bg-[var(--color-primary)] text-white hover:bg-red-700 hover:shadow-lg hover:shadow-red-900/30 active:scale-95"
              }`}
            >
              <ShoppingBag
                className={`w-5 h-5 ${isAdding ? "animate-bounce" : ""}`}
              />
              {isAdding
                ? "Added to Cart!"
                : `Add to Order • ${formatNaira(totalPrice)}`}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
