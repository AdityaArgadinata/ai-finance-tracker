import { createElement, type ComponentType } from "react";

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

const APPLE_EMOJI_CDN = "https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64";

const makeEmojiIcon = (unified: string): ComponentType => {
  const src = `${APPLE_EMOJI_CDN}/${unified}.png`;
  const EmojiIcon = () =>
    createElement("img", {
      src,
      alt: "",
      width: 18,
      height: 18,
      loading: "lazy",
      decoding: "async",
      style: { width: 18, height: 18, objectFit: "contain", display: "block" },
    });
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
