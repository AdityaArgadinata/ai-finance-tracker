import {
  Car,
  Cigarette,
  Coffee,
  Film,
  GraduationCap,
  Heart,
  HeartPulse,
  Receipt,
  Shirt,
  ShoppingBag,
  Sparkles,
  Utensils,
  Wallet,
} from "lucide-react";

export function getCategoryIcon(category: string) {
  switch (category) {
    case "Cafe":
      return Coffee;
    case "Makanan & Minuman":
      return Utensils;
    case "Transportasi":
      return Car;
    case "Belanja":
      return ShoppingBag;
    case "Skincare":
      return Sparkles;
    case "Laundry":
      return Shirt;
    case "Tagihan & Utilitas":
      return Receipt;
    case "Hiburan":
      return Film;
    case "Kesehatan":
      return HeartPulse;
    case "Pendidikan":
      return GraduationCap;
    case "Date":
      return Heart;
    case "Rokok":
      return Cigarette;
    default:
      return Wallet;
  }
}
