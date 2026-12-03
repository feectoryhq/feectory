// Extra line icons for the Collections and Projects screens (same style as ../icons).

import type { IconProps } from "../icons";

function Svg({ size = 18, strokeWidth = 1.8, children, fill = "none", ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

// Arrow out of a tray: the "Share" and upload icon from the design.
export const UploadIcon = (p: IconProps) => (
  <Svg {...p}><path d="M12 15V4" /><path d="M7.5 8.5L12 4l4.5 4.5" /><path d="M4.5 13v5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5" /></Svg>
);
export const ImageIcon = (p: IconProps) => (
  <Svg {...p}><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9.5" r="1.5" /><path d="M20 15l-4.5-4.5L6 20" /></Svg>
);
export const FileIcon = (p: IconProps) => (
  <Svg {...p}><path d="M7 3.5h6.5L18 8v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5z" /><path d="M13 3.5V8h5" /></Svg>
);
export const BulletListIcon = (p: IconProps) => (
  <Svg {...p}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="0.8" /><circle cx="4.5" cy="12" r="0.8" /><circle cx="4.5" cy="18" r="0.8" /></Svg>
);
export const ChainIcon = (p: IconProps) => (
  <Svg {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Svg>
);
