import { createElement, type ComponentType } from "react";
import { Emoji } from "emoji-picker-react";

const CATEGORY_EMOJI: Record<string, string> = {
  Cafe: "2615",
  "Makanan & Minuman": "1f37d-fe0f",
  Transportasi: "1f697",
  Belanja: "1f6cd-fe0f",
  Skincare: "2728",
  Laundry: "1f455",
  "Tagihan & Utilitas": "1f9fe",
  Hiburan: "1f3ac",
  Kesehatan: "1f48a",
  Pendidikan: "1f393",
  Date: "2764-fe0f",
  Rokok: "1f6ac",
  Gaji: "1f4b0",
  Investasi: "1f4c8",
  Bisnis: "1f4bc",
};

const makeEmojiIcon = (unified: string): ComponentType => {
  const EmojiIcon = () =>
    createElement(Emoji, { unified, emojiStyle: "apple", size: 18 });
  EmojiIcon.displayName = `CategoryEmoji(${unified})`;
  return EmojiIcon;
};

const ICON_CACHE = new Map<string, ComponentType>();

export function getCategoryIcon(category: string): ComponentType {
  const unified = CATEGORY_EMOJI[category] ?? "1f4b3";
  let icon = ICON_CACHE.get(unified);
  if (!icon) {
    icon = makeEmojiIcon(unified);
    ICON_CACHE.set(unified, icon);
  }
  return icon;
}
