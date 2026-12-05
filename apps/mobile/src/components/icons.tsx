import type { ReactNode } from "react";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

import { Brand } from "@/constants/theme";

/**
 * Icon shapes mirror lucide-react (the web app's icon set) so both clients
 * render the same glyphs. Each function keeps the mobile prop API.
 */

export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.08 7.95-2.91l-3.88-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </Svg>
  );
}

export function EyeIcon({
  hidden,
  size = 19,
  color = Brand.ink55,
}: {
  hidden: boolean;
  size?: number;
  color?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {hidden ? (
        <>
          <Path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
          <Path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
          <Path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
          <Path d="m2 2 20 20" />
        </>
      ) : (
        <>
          <Path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
          <Circle cx="12" cy="12" r="3" />
        </>
      )}
    </Svg>
  );
}

export function CheckIcon({
  size = 14,
  color = Brand.moss,
  strokeWidth = 2.2,
}: {
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M20 6 9 17l-5-5" />
    </Svg>
  );
}

export function ArrowUpRightIcon({
  size = 16,
  color = Brand.paper,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M7 7h10v10" />
      <Path d="M7 17 17 7" />
    </Svg>
  );
}

export function BellIcon({
  size = 18,
  color = Brand.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M10.268 21a2 2 0 0 0 3.464 0" />
      <Path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
    </StrokeIcon>
  );
}

function StrokeIcon({
  size,
  color,
  strokeWidth = 1.7,
  children,
}: {
  size: number;
  color: string;
  strokeWidth?: number;
  children: ReactNode;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  );
}

export function HomeIcon({
  size = 22,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      <Path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </StrokeIcon>
  );
}

export function CompassIcon({
  size = 22,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Circle cx="12" cy="12" r="10" />
      <Path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" />
    </StrokeIcon>
  );
}

export function PlusCircleIcon({
  size = 22,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Circle cx="12" cy="12" r="10" />
      <Path d="M8 12h8" />
      <Path d="M12 8v8" />
    </StrokeIcon>
  );
}

export function ChatIcon({
  size = 22,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" />
    </StrokeIcon>
  );
}

export function PersonIcon({
  size = 22,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Circle cx="12" cy="8" r="5" />
      <Path d="M20 21a8 8 0 0 0-16 0" />
    </StrokeIcon>
  );
}

export function ChevronLeftIcon({
  size = 18,
  color = Brand.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color} strokeWidth={1.8}>
      <Path d="m15 18-6-6 6-6" />
    </StrokeIcon>
  );
}

export function ChevronDownIcon({
  size = 16,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color} strokeWidth={1.8}>
      <Path d="m6 9 6 6 6-6" />
    </StrokeIcon>
  );
}

export function MapPinIcon({
  size = 20,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <Circle cx="12" cy="10" r="3" />
    </StrokeIcon>
  );
}

export function PawIcon({
  size = 20,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Circle cx="11" cy="4" r="2" />
      <Circle cx="18" cy="8" r="2" />
      <Circle cx="20" cy="16" r="2" />
      <Path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z" />
    </StrokeIcon>
  );
}

export function PlayIcon({
  size = 18,
  color = Brand.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
    </StrokeIcon>
  );
}

export function DocumentIcon({
  size = 18,
  color = Brand.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
      <Path d="M14 2v5a1 1 0 0 0 1 1h5" />
    </StrokeIcon>
  );
}

export function BookIcon({
  size = 18,
  color = Brand.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M12 5v16" />
      <Path d="M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z" />
    </StrokeIcon>
  );
}

export function ExpandIcon({
  size = 16,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M15 3h6v6" />
      <Path d="m21 3-7 7" />
      <Path d="m3 21 7-7" />
      <Path d="M9 21H3v-6" />
    </StrokeIcon>
  );
}

export function CloseIcon({
  size = 18,
  color = Brand.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M18 6 6 18" />
      <Path d="m6 6 12 12" />
    </StrokeIcon>
  );
}

export function LocateIcon({
  size = 18,
  color = Brand.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Line x1="2" x2="5" y1="12" y2="12" />
      <Line x1="19" x2="22" y1="12" y2="12" />
      <Line x1="12" x2="12" y1="2" y2="5" />
      <Line x1="12" x2="12" y1="19" y2="22" />
      <Circle cx="12" cy="12" r="7" />
    </StrokeIcon>
  );
}

export function SearchIcon({
  size = 18,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="m21 21-4.34-4.34" />
      <Circle cx="11" cy="11" r="8" />
    </StrokeIcon>
  );
}

export function SendIcon({
  size = 18,
  color = Brand.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <Path d="m21.854 2.147-10.94 10.939" />
    </StrokeIcon>
  );
}

export function PaperclipIcon({
  size = 18,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551" />
    </StrokeIcon>
  );
}

export function PencilIcon({
  size = 16,
  color = Brand.ink,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
      <Path d="m15 5 4 4" />
    </StrokeIcon>
  );
}

export function ChartIcon({
  size = 18,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <Path d="M18 17V9" />
      <Path d="M13 17V5" />
      <Path d="M8 17v-3" />
    </StrokeIcon>
  );
}

export function PhoneIcon({
  size = 16,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384" />
    </StrokeIcon>
  );
}

export function MailIcon({
  size = 16,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Rect x="2" y="4" width="20" height="16" rx="2" />
      <Path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" />
    </StrokeIcon>
  );
}

export function LockIcon({
  size = 14,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <Path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </StrokeIcon>
  );
}

export function ShieldIcon({
  size = 15,
  color = Brand.moss,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <Path d="m9 12 2 2 4-4" />
    </StrokeIcon>
  );
}

export function CalendarIcon({
  size = 16,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M8 2v3" />
      <Path d="M16 2v3" />
      <Rect x="3" y="3" width="18" height="18" rx="2" />
      <Path d="M3 9h18" />
      <Path d="M8 13h.01" />
      <Path d="M12 13h.01" />
      <Path d="M16 13h.01" />
      <Path d="M8 17h.01" />
      <Path d="M12 17h.01" />
      <Path d="M16 17h.01" />
    </StrokeIcon>
  );
}

export function PaletteIcon({
  size = 18,
  color = Brand.ink55,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <StrokeIcon size={size} color={color}>
      <Path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z" />
      <Circle cx="13.5" cy="6.5" r="0.5" fill={color} />
      <Circle cx="17.5" cy="10.5" r="0.5" fill={color} />
      <Circle cx="6.5" cy="12.5" r="0.5" fill={color} />
      <Circle cx="8.5" cy="7.5" r="0.5" fill={color} />
    </StrokeIcon>
  );
}
