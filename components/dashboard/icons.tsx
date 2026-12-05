// Line icons from the design handoff. All are 24x24, stroke = currentColor.

import type { SVGProps } from "react";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  size?: number | string;
  strokeWidth?: number | string;
};

function Svg({ size = 18, strokeWidth = 1.7, children, fill = "none", ...rest }: IconProps) {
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

export const LibraryIcon = (p: IconProps) => (
  <Svg {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><path d="M10.5 9.5v5l4-2.5z" /></Svg>
);
export const AppsIcon = (p: IconProps) => (
  <Svg {...p}><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></Svg>
);
export const BookmarkIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Svg fill={filled ? "currentColor" : "none"} {...p}><path d="M7 4.5h10a1 1 0 0 1 1 1v14l-6-3.5-6 3.5v-14a1 1 0 0 1 1-1z" /></Svg>
);
export const FolderIcon = (p: IconProps) => (
  <Svg {...p}><path d="M3.5 7.5a2 2 0 0 1 2-2h3.6l2 2h7.4a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /></Svg>
);
export const HookIcon = (p: IconProps) => (
  <Svg {...p}><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M12.6 8.5l-1.9 3.5h2.6l-1.9 3.5" /></Svg>
);
export const SlidesIcon = (p: IconProps) => (
  <Svg {...p}><rect x="3.5" y="7.5" width="13" height="12" rx="2" /><path d="M7.5 4.5h11a2 2 0 0 1 2 2v9" /></Svg>
);
export const PlusIcon = (p: IconProps) => (
  <Svg strokeWidth={2} {...p}><path d="M12 5v14M5 12h14" /></Svg>
);
export const SearchIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></Svg>
);
export const ChevronDownIcon = (p: IconProps) => (
  <Svg strokeWidth={2} {...p}><path d="M6 9l6 6 6-6" /></Svg>
);
export const ChevronRightIcon = (p: IconProps) => (
  <Svg strokeWidth={2} {...p}><path d="M9 6l6 6-6 6" /></Svg>
);
export const ChevronLeftIcon = (p: IconProps) => (
  <Svg strokeWidth={2} {...p}><path d="M15 6l-6 6 6 6" /></Svg>
);
export const SidebarIcon = (p: IconProps) => (
  <Svg {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M9.5 4.5v15" /></Svg>
);
export const UpDownIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M8 9l4-4 4 4" /><path d="M8 15l4 4 4-4" /></Svg>
);
export const CloseIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>
);
export const GridIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></Svg>
);
export const ListIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M4 6h16M4 12h16M4 18h16" /></Svg>
);
export const MenuIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Svg>
);
export const LinkIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Svg>
);
export const PlayIcon = ({ size = 18, ...p }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...p}><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
);
export const PauseIcon = ({ size = 18, ...p }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...p}><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>
);
export const SparkleIcon = (p: IconProps) => (
  <Svg strokeWidth={2} {...p}><path d="M12 4l1.8 4.7 4.7 1.8-4.7 1.8L12 17l-1.8-4.7-4.7-1.8 4.7-1.8z" /></Svg>
);
export const UserIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5a7 7 0 0 1 14 0" /></Svg>
);
export const CardIcon = (p: IconProps) => (
  <Svg {...p}><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10.5h18M7 15h3" /></Svg>
);
export const GearIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2.1 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2.1 1.2L10 21h4l.5-2.6a7 7 0 0 0 2.1-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z" /></Svg>
);
export const LogoutIcon = (p: IconProps) => (
  <Svg {...p}><path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h9" /></Svg>
);
export const CheckIcon = (p: IconProps) => (
  <Svg strokeWidth={2} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
);
export const ExternalIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M14 5h5v5" /><path d="M19 5l-8 8" /><path d="M18 14v4a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 18V7.5A1.5 1.5 0 0 1 6.5 6H10" /></Svg>
);
export const MoreIcon = (p: IconProps) => (
  <Svg strokeWidth={2} {...p}><circle cx="5.5" cy="12" r=".8" /><circle cx="12" cy="12" r=".8" /><circle cx="18.5" cy="12" r=".8" /></Svg>
);
export const ShareIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><circle cx="17" cy="6" r="2.5" /><circle cx="7" cy="12" r="2.5" /><circle cx="17" cy="18" r="2.5" /><path d="M9.2 10.8l5.6-3.4M9.2 13.2l5.6 3.4" /></Svg>
);
export const CopyIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" /></Svg>
);
export const TrashIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></Svg>
);
export const EditIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M5 19h4l10-10-4-4L5 15z" /><path d="M13.5 6.5l4 4" /></Svg>
);
export const LockIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></Svg>
);
export const UsersIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><circle cx="9" cy="9" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><path d="M15.5 6.2a3 3 0 0 1 0 5.6M17 14a5.5 5.5 0 0 1 3.5 5" /></Svg>
);
export const DownloadIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" /><path d="M5 19.5h14" /></Svg>
);
export const VolumeIcon = (p: IconProps) => (
  <Svg strokeWidth={1.8} {...p}><path d="M5 9.5h3l4-3.5v12l-4-3.5H5z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></Svg>
);

// The real brand mark from /public/logo.svg.
export function Logo({ height = 24, className = "" }: { height?: number; className?: string }) {
  const width = Math.round((height * 736) / 1218);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/logo.svg" width={width} height={height} alt="" aria-hidden="true" className={className} />
  );
}
