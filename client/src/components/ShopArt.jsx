// Photo for each business type, served from client/public/shop-art.
// The flat SVG drawing below stays as a fallback if a photo fails to load.
import { useState } from "react";

const PHOTOS = {
  bakery: "/shop-art/bakery.jpg",
  fastfood: "/shop-art/fastfood.jpg",
  mart: "/shop-art/mart.jpg",
  pharmacy: "/shop-art/pharmacy.jpg",
  salon: "/shop-art/salon.jpg",
};

// Simple flat illustrations for each business type, drawn inline so no
// external image is needed. All art uses the off-white and teal palette.
const ART = {
  pharmacy: (
    <g>
      <rect fill="#FFFFFF" height="46" rx="4" stroke="#0F766E" strokeWidth="2" width="76" x="22" y="24" />
      <rect fill="#0F766E" height="8" width="76" x="22" y="24" />
      <rect fill="#2F7D5B" height="16" width="5" x="57" y="34" />
      <rect fill="#2F7D5B" height="5" width="16" x="52" y="39" />
      <rect fill="#0F766E" height="12" width="14" x="53" y="58" />
      <rect fill="#D97706" height="6" width="10" x="30" y="36" />
      <rect fill="#D97706" height="6" width="10" x="80" y="36" />
      <rect fill="#FAF7F0" height="4" width="76" x="22" y="70" />
    </g>
  ),
  fastfood: (
    <g>
      <path d="M28 44 Q28 28 60 28 Q92 28 92 44 Z" fill="#D97706" />
      <rect fill="#2F7D5B" height="6" rx="3" width="68" x="26" y="46" />
      <rect fill="#7C4A21" height="8" rx="3" width="68" x="26" y="54" />
      <path d="M28 62 Q60 72 92 62 L92 66 Q60 74 28 66 Z" fill="#D97706" />
      <circle cx="48" cy="36" fill="#FAF7F0" r="2" />
      <circle cx="62" cy="33" fill="#FAF7F0" r="2" />
      <circle cx="74" cy="37" fill="#FAF7F0" r="2" />
    </g>
  ),
  bakery: (
    <g>
      <rect fill="#FFFFFF" height="26" rx="4" stroke="#0F766E" strokeWidth="2" width="64" x="28" y="42" />
      <rect fill="#F3C969" height="8" rx="4" width="64" x="28" y="42" />
      <rect fill="#0F766E" height="12" width="4" x="58" y="28" />
      <circle cx="60" cy="24" fill="#D97706" r="4" />
      <circle cx="40" cy="58" fill="#D97706" r="2" />
      <circle cx="56" cy="58" fill="#2F7D5B" r="2" />
      <circle cx="72" cy="58" fill="#D97706" r="2" />
      <rect fill="#FAF7F0" height="4" width="76" x="22" y="70" />
    </g>
  ),
  mart: (
    <g>
      <rect fill="#FFFFFF" height="34" rx="4" stroke="#0F766E" strokeWidth="2" width="76" x="22" y="32" />
      <path d="M18 32 L22 18 L98 18 L102 32 Z" fill="#0F766E" />
      <rect fill="#FAF7F0" height="14" width="6" x="30" y="18" />
      <rect fill="#FAF7F0" height="14" width="6" x="50" y="18" />
      <rect fill="#FAF7F0" height="14" width="6" x="70" y="18" />
      <rect fill="#FAF7F0" height="14" width="6" x="88" y="18" />
      <rect fill="#0F766E" height="16" width="16" x="52" y="50" />
      <rect fill="#2F7D5B" height="10" width="12" x="28" y="40" />
      <rect fill="#D97706" height="10" width="12" x="80" y="40" />
    </g>
  ),
  salon: (
    <g>
      <circle cx="60" cy="30" fill="#FFFFFF" r="14" stroke="#0F766E" strokeWidth="2" />
      <circle cx="60" cy="30" fill="#FAF7F0" r="9" />
      <rect fill="#0F766E" height="22" rx="4" width="30" x="45" y="46" />
      <rect fill="#2F7D5B" height="6" width="30" x="45" y="46" />
      <rect fill="#0F766E" height="4" width="6" x="57" y="68" />
      <rect fill="#0F766E" height="4" rx="2" width="24" x="48" y="72" />
      <circle cx="82" cy="58" fill="#D97706" r="3" />
    </g>
  ),
};

const LABELS = {
  bakery: "Bakery",
  fastfood: "Fast Food",
  mart: "Mart",
  pharmacy: "Pharmacy",
  salon: "Salon",
};

export function typeLabel(type) {
  return LABELS[type] || type;
}

export default function ShopArt({ type, className }) {
  const [failed, setFailed] = useState(false);
  if (!failed) {
    return (
      <img
        alt={typeLabel(type)}
        className={`${className || ""} object-cover`}
        onError={() => setFailed(true)}
        src={PHOTOS[type] || PHOTOS.mart}
      />
    );
  }
  return (
    <svg
      aria-label={typeLabel(type)}
      className={className}
      role="img"
      viewBox="0 0 120 80"
    >
      <rect fill="#FAF7F0" height="80" width="120" />
      {ART[type] || ART.mart}
    </svg>
  );
}

// ArcSale logo: the official brand image at /logo.png, with the old
// drawn mark kept only as a fallback if the image fails to load.
// The white background blends into the page with multiply.
export function ArcSaleLogo({ size = 44 }) {
  const [failed, setFailed] = useState(false);
  if (!failed) {
    return (
      <img
        alt="ArcSale"
        height={size}
        onError={() => setFailed(true)}
        src="/logo.png"
        style={{ mixBlendMode: "multiply" }}
        width={size}
      />
    );
  }
  return (
    <svg
      aria-label="ArcSale"
      height={size}
      role="img"
      viewBox="0 0 48 48"
      width={size}
    >
      <rect fill="#0F766E" height="48" rx="10" width="48" />
      <path d="M24 10 L36 34 L31 34 L24 19 L17 34 L12 34 Z" fill="#FFFFFF" />
      <rect fill="#FFFFFF" height="2" rx="1" width="14" x="17" y="37" />
      <rect fill="#FFFFFF" height="2" rx="1" width="10" x="19" y="41" />
    </svg>
  );
}
