import Link from "next/link";
import { MapPin, Phone, Mail, LifeBuoy } from "lucide-react";
import { FebniksLogo } from "@/components/brand/FebniksLogo";

export function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-400 py-14 px-4 mt-auto">
      <div className="container mx-auto max-w-[1400px]">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-gray-800">
          <div className="md:col-span-2">
            <Link
              href="/"
              aria-label="FEBNIKS Fish Cuisine Home"
              className="inline-flex items-center mb-4 hover:opacity-90 transition-opacity"
            >
              <FebniksLogo variant="horizontal" tone="dark" size="lg" />
            </Link>
            <p className="text-sm text-gray-400 max-w-sm leading-relaxed mb-5">
              Fresh farm-to-table fish meals, hygienically smoked Mangala, and
              signature Abuja grills prepared daily.
            </p>
            <div className="flex flex-wrap gap-3 text-xs font-bold">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-full bg-gray-800 text-gray-200 hover:bg-[var(--color-primary)] hover:text-white transition-colors"
              >
                Instagram
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-full bg-gray-800 text-gray-200 hover:bg-[var(--color-primary)] hover:text-white transition-colors"
              >
                X (Twitter)
              </a>
              <a
                href="https://wa.me/2348000000000"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-full bg-gray-800 text-gray-200 hover:bg-[var(--color-primary)] hover:text-white transition-colors"
              >
                WhatsApp
              </a>
            </div>
          </div>

          <div>
            <h4 className="text-white font-black text-sm uppercase tracking-wider mb-4">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-sm font-medium">
              <li>
                <Link href="/home" className="hover:text-white transition-colors">
                  Ordering Homepage (/home)
                </Link>
              </li>
              <li>
                <Link href="/menu" className="hover:text-white transition-colors">
                  Full Menu (/menu)
                </Link>
              </li>
              <li>
                <Link href="/orders" className="hover:text-white transition-colors">
                  My Orders (/orders)
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-white transition-colors">
                  Your Cart (/cart)
                </Link>
              </li>
              <li>
                <Link
                  href="/support"
                  className="hover:text-white transition-colors inline-flex items-center gap-1.5 text-gray-200"
                >
                  <LifeBuoy className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                  <span>Contact support</span>
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white transition-colors">
                  Sign In (/login)
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-black text-sm uppercase tracking-wider mb-4">
              Contact Us
            </h4>
            <ul className="space-y-3 text-sm font-medium">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[var(--color-primary)] shrink-0 mt-1" />
                <span>Wuse II, Abuja, Nigeria</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
                <span>+234 800 FEBNIKS</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
                <span>hello@febnikskitchen.com</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-4">
          <p>&copy; {new Date().getFullYear()} Febniks Kitchen. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/support" className="hover:text-gray-300">
              Contact support
            </Link>
            <Link href="/profile" className="hover:text-gray-300">
              Account
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
