"use client";
import Link from "next/link";
import Image from "next/image";
import {
  ShoppingCart,
  User,
  MapPin,
  ChevronDown,
  Search,
  UtensilsCrossed,
  ClipboardList,
  LogOut,
  Home,
  LifeBuoy,
} from "lucide-react";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { FebniksLogo } from "@/components/brand/FebniksLogo";
import { motion, AnimatePresence } from "framer-motion";

interface HeaderProps {
  onOpenCart?: () => void;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
}

const ABUJA_NEIGHBORHOODS = [
  "Wuse II, Abuja",
  "Maitama, Abuja",
  "Asokoro, Abuja",
  "Gwarinpa, Abuja",
  "Jabi, Abuja",
];

export function Header({
  onOpenCart,
  searchValue,
  onSearchChange,
}: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [deliveryLocation, setDeliveryLocation] = useState("Wuse II, Abuja");
  const [isLocationDropdownOpen, setIsLocationDropdownOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchValue ?? "");
  const { user, isAuthenticated, logout } = useAuth();
  const { totalItemsCount } = useCart();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (searchValue !== undefined) {
      setLocalSearch(searchValue);
    }
  }, [searchValue]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = localSearch.trim();
    if (trimmed) {
      router.push(`/menu?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/menu");
    }
  };

  const handleLogout = async () => {
    setIsUserDropdownOpen(false);
    await logout();
    router.push("/");
  };

  const firstName = user?.name?.trim().split(" ")[0] || "Account";
  const signInHref =
    pathname && pathname !== "/" && pathname !== "/login"
      ? `/login?next=${encodeURIComponent(pathname)}`
      : "/login";

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 bg-white ${
        isScrolled ? "shadow-sm py-3" : "border-b border-gray-100 py-4"
      }`}
    >
      <div className="container mx-auto px-4 max-w-[1400px]">
        <div className="flex justify-between items-center gap-3 lg:gap-6">
          <div className="flex items-center gap-4 lg:gap-6 shrink-0">
            <Link
              href="/"
              aria-label="FEBNIKS Fish Cuisine Home"
              className="inline-flex items-center hover:opacity-90 transition-opacity"
            >
              <FebniksLogo variant="horizontal" tone="light" size="md" />
            </Link>

            <nav className="hidden md:flex items-center gap-1 bg-gray-100/80 p-1 rounded-full border border-gray-200/60">
              <Link
                href="/home"
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                  pathname === "/home"
                    ? "bg-white text-gray-900 shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                Home
              </Link>
              <Link
                href="/menu"
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                  pathname?.startsWith("/menu")
                    ? "bg-[var(--color-primary)] text-white shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <UtensilsCrossed className="w-3.5 h-3.5" />
                Menu
              </Link>
              <Link
                href="/orders"
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                  pathname?.startsWith("/orders")
                    ? "bg-white text-gray-900 shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                My Orders
              </Link>
              <Link
                href="/support"
                className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                  pathname?.startsWith("/support")
                    ? "bg-white text-gray-900 shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <LifeBuoy className="w-3.5 h-3.5" />
                Contact support
              </Link>
            </nav>

            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setIsLocationDropdownOpen(!isLocationDropdownOpen)
                }
                className="hidden xl:flex items-center gap-2.5 hover:bg-gray-50 px-3 py-1.5 rounded-full transition-colors group"
              >
                <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0 group-hover:bg-gray-200 transition-colors">
                  <MapPin className="w-4 h-4 text-[var(--color-primary)]" />
                </div>
                <div className="text-left">
                  <span className="block text-[9px] font-black text-gray-400 uppercase tracking-widest leading-none mb-0.5">
                    Delivering to
                  </span>
                  <span className="text-xs font-bold text-gray-900 flex items-center gap-1">
                    {deliveryLocation}{" "}
                    <ChevronDown className="w-3 h-3 text-gray-500" />
                  </span>
                </div>
              </button>

              {isLocationDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setIsLocationDropdownOpen(false)}
                  />
                  <div className="absolute left-0 mt-2 w-56 bg-white border border-gray-100 rounded-2xl shadow-xl py-2 z-40">
                    <div className="px-4 py-1.5 text-[10px] font-black text-gray-400 uppercase tracking-wider">
                      Select Abuja Area
                    </div>
                    {ABUJA_NEIGHBORHOODS.map((loc) => (
                      <button
                        type="button"
                        key={loc}
                        onClick={() => {
                          setDeliveryLocation(loc);
                          setIsLocationDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-sm font-bold transition-colors flex items-center justify-between ${
                          deliveryLocation === loc
                            ? "bg-red-50 text-[var(--color-primary)]"
                            : "text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {loc}
                        {deliveryLocation === loc && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="hidden lg:block flex-grow max-w-md relative group"
          >
            <div className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[var(--color-primary)] transition-colors pointer-events-none">
              <Search className="w-full h-full" />
            </div>
            <input
              type="text"
              value={localSearch}
              onChange={(e) => {
                setLocalSearch(e.target.value);
                onSearchChange?.(e.target.value);
              }}
              placeholder="Search for grilled fish, pepper soup..."
              className="w-full bg-gray-100 hover:bg-gray-200/70 focus:bg-white border-2 border-transparent focus:border-[var(--color-primary)] transition-all rounded-full py-2.5 pl-10 pr-5 text-sm font-bold text-gray-900 outline-none"
            />
          </form>

          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            <Link
              href="/menu"
              className="md:hidden text-xs font-black bg-red-50 text-[var(--color-primary)] px-3.5 py-2 rounded-full border border-red-100"
            >
              Menu
            </Link>
            <Link
              href="/support"
              aria-label="Contact support"
              className="md:hidden inline-flex items-center gap-1 text-xs font-bold bg-gray-100 text-gray-700 px-3 py-2 rounded-full border border-gray-200 hover:bg-gray-200 transition-colors"
            >
              <LifeBuoy className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span className="hidden xs:inline">Support</span>
            </Link>

            {isAuthenticated && user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                  className="flex items-center gap-2.5 hover:bg-gray-50 px-2.5 py-1.5 rounded-full transition-colors border border-gray-200/80"
                >
                  <div className="relative w-9 h-9 rounded-full bg-gray-900 flex items-center justify-center text-white font-black text-sm overflow-hidden shrink-0">
                    {user.avatar_url ? (
                      <Image
                        src={user.avatar_url}
                        alt={firstName}
                        fill
                        sizes="36px"
                        className="object-cover"
                      />
                    ) : (
                      <span>{firstName.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <span className="text-sm font-bold text-gray-900 hidden sm:block">
                    {firstName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-500 mr-1" />
                </button>

                {isUserDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setIsUserDropdownOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-56 bg-white border border-gray-100 rounded-2xl shadow-xl py-2 z-40">
                      <div className="px-4 py-2.5 border-b border-gray-100">
                        <p className="text-sm font-black text-gray-900 truncate">
                          {user.name}
                        </p>
                        <p className="text-xs font-medium text-gray-500 truncate">
                          {user.email}
                        </p>
                      </div>

                      <div className="py-1">
                        <Link
                          href="/orders"
                          onClick={() => setIsUserDropdownOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                        >
                          <ClipboardList className="w-4 h-4 text-[var(--color-primary)]" />
                          <span>My Orders</span>
                        </Link>
                        <Link
                          href="/profile"
                          onClick={() => setIsUserDropdownOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                        >
                          <User className="w-4 h-4 text-[var(--color-primary)]" />
                          <span>Profile</span>
                        </Link>
                        <Link
                          href="/support"
                          onClick={() => setIsUserDropdownOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                        >
                          <LifeBuoy className="w-4 h-4 text-[var(--color-primary)]" />
                          <span>Contact support</span>
                        </Link>
                      </div>

                      <div className="border-t border-gray-100 pt-1">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 transition-colors text-left"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Logout</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <Link
                href={signInHref}
                className="text-sm font-bold bg-gray-900 text-white px-5 py-2.5 rounded-full hover:bg-black transition-colors shadow-xs"
              >
                Sign in
              </Link>
            )}

            {onOpenCart ? (
              <motion.button
                id="cart-icon-header"
                type="button"
                key={totalItemsCount}
                onClick={onOpenCart}
                initial={{ scale: 1 }}
                animate={
                  totalItemsCount > 0
                    ? {
                        scale: [1, 1.2, 0.9, 1.1, 1],
                      }
                    : { scale: 1 }
                }
                transition={{ duration: 0.4 }}
                aria-label="Open cart"
                className="relative p-3 bg-gray-900 text-white rounded-full hover:bg-black transition-all shadow-md shadow-gray-900/20"
              >
                <ShoppingCart className="w-5 h-5" />
                <AnimatePresence>
                  {totalItemsCount > 0 && (
                    <motion.span
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      className="absolute -top-1.5 -right-1.5 bg-[var(--color-primary)] text-white text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full shadow-md border-2 border-white"
                    >
                      {totalItemsCount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            ) : (
              <Link
                id="cart-icon-header"
                href="/cart"
                aria-label="View cart"
                className="relative p-3 bg-gray-900 text-white rounded-full hover:bg-black transition-all shadow-md shadow-gray-900/20"
              >
                <ShoppingCart className="w-5 h-5" />
                {totalItemsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[var(--color-primary)] text-white text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full shadow-md border-2 border-white">
                    {totalItemsCount}
                  </span>
                )}
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
