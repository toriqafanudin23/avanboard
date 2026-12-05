import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function LineIcon({ children, className = 'size-5', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

export function GripIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="9" cy="6" r="1" fill="currentColor" />
      <circle cx="15" cy="6" r="1" fill="currentColor" />
      <circle cx="9" cy="12" r="1" fill="currentColor" />
      <circle cx="15" cy="12" r="1" fill="currentColor" />
      <circle cx="9" cy="18" r="1" fill="currentColor" />
      <circle cx="15" cy="18" r="1" fill="currentColor" />
    </LineIcon>
  );
}

export function PenIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </LineIcon>
  );
}

export function HighlighterIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m9 11-6 6v3h9l3-3" />
      <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
    </LineIcon>
  );
}

export function EraserIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
      <path d="M22 21H7" />
      <path d="m5 11 9 9" />
    </LineIcon>
  );
}

export function SelectIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="4" y="4" width="16" height="16" rx="2" strokeDasharray="3 3" />
    </LineIcon>
  );
}

export function LassoIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 4c4.4 0 8 2.2 8 5s-3.6 5-8 5-8-2.2-8-5 3.6-5 8-5z" strokeDasharray="3 3" />
      <path d="M9 14c-.5 2-1.5 3.2-3 3.8 1.2 1.6 3.6 1.4 4.4-.4" />
    </LineIcon>
  );
}

export function GroupIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="3" width="18" height="18" rx="2" strokeDasharray="3 3" />
      <rect x="7" y="7" width="5" height="5" rx="1" />
      <rect x="12" y="12" width="5" height="5" rx="1" />
    </LineIcon>
  );
}

export function UngroupIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </LineIcon>
  );
}

export function PanIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 9l-3 3 3 3" />
      <path d="M9 5l3-3 3 3" />
      <path d="M15 19l-3 3-3-3" />
      <path d="M19 9l3 3-3 3" />
      <path d="M2 12h20" />
      <path d="M12 2v20" />
    </LineIcon>
  );
}

export function ShapeToolIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="9" cy="15" r="5" />
      <rect x="11" y="4" width="9" height="9" rx="1.5" />
    </LineIcon>
  );
}

export function LaserIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 3v3" />
      <path d="m18.4 5.6-2.1 2.1" />
      <path d="M21 12h-3" />
      <path d="m5.6 5.6 2.1 2.1" />
      <path d="M3 12h3" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="m12 14.5-6 6" />
    </LineIcon>
  );
}

export function FormulaIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M18 5H7l6 7-6 7h11" />
    </LineIcon>
  );
}

export function GraphIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 3v18h18" />
      <path d="M6 17c2-9 4-11 6-11s4 2 6 11" />
    </LineIcon>
  );
}

export function InsertIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </LineIcon>
  );
}

export function UndoIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </LineIcon>
  );
}

export function RedoIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    </LineIcon>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m15 18-6-6 6-6" />
    </LineIcon>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m9 18 6-6-6-6" />
    </LineIcon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </LineIcon>
  );
}

export function MoreDotsIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="5" cy="12" r="1.2" fill="currentColor" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
      <circle cx="19" cy="12" r="1.2" fill="currentColor" />
    </LineIcon>
  );
}

export function MenuLinesIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h12" />
    </LineIcon>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m5 12 5 5L20 7" />
    </LineIcon>
  );
}

export function PageIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5" />
    </LineIcon>
  );
}

export function HideUiIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 15h18" />
    </LineIcon>
  );
}

export function ShowUiIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </LineIcon>
  );
}

export function LineShapeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 19 19 5" />
    </LineIcon>
  );
}

export function ArrowShapeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 19 19 5" />
      <path d="M10 5h9v9" />
    </LineIcon>
  );
}

export function RectShapeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="5" y="5" width="14" height="14" rx="1.5" />
    </LineIcon>
  );
}

export function TriangleShapeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 4 4 19h16Z" />
    </LineIcon>
  );
}

export function CircleShapeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="12" cy="12" r="7" />
    </LineIcon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </LineIcon>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 12h14" />
    </LineIcon>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </LineIcon>
  );
}

export function EyeOffIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M10.7 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9" />
      <path d="M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="m3 3 18 18" />
    </LineIcon>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4 7h16" />
      <path d="M9 7V4h6v3" />
      <path d="M6 7l1 13h10l1-13" />
      <path d="M10 11v5" />
      <path d="M14 11v5" />
    </LineIcon>
  );
}

export function PinIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </LineIcon>
  );
}

export function TangentIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 18c4 0 6-3 9-7s5-5 9-5" />
      <path d="M4 20 20 4" strokeDasharray="2 3" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </LineIcon>
  );
}

export function AreaIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 20h18" />
      <path d="M5 20V10c3-5 11-5 14 0v10" />
      <path d="M9 20v-8" />
      <path d="M13 20V9" />
      <path d="M17 20v-8" />
    </LineIcon>
  );
}

export function GridLinesIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 12h16" />
      <path d="M12 4v16" />
      <path d="M8 4v16" />
      <path d="M16 4v16" />
    </LineIcon>
  );
}

export function TextSizeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 18 8 6l5 12" />
      <path d="M4.8 14h6.4" />
      <path d="M15 9h6" />
      <path d="M18 9v9" />
    </LineIcon>
  );
}

export function TransformIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4 18 9 8l5 10Z" />
      <path d="M14 6h5v5" />
      <path d="M19 6 13 12" />
    </LineIcon>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M7 4.5v15l12-7.5Z" />
    </LineIcon>
  );
}

export function ResetIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4 12a8 8 0 1 0 2.5-5.8" />
      <path d="M4 4v5h5" />
    </LineIcon>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 4v11" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 20h14" />
    </LineIcon>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 16V5" />
      <path d="m7 10 5-5 5 5" />
      <path d="M5 20h14" />
    </LineIcon>
  );
}

export function FullscreenIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </LineIcon>
  );
}

export function ExitFullscreenIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M8 3v3a2 2 0 0 1-2 2H3" />
      <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
      <path d="M3 16h3a2 2 0 0 1 2 2v3" />
      <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
    </LineIcon>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </LineIcon>
  );
}

export function PasteIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="5" y="5" width="14" height="16" rx="2" />
      <path d="M9 5V3h6v2" />
      <path d="M9 12h6" />
      <path d="M9 16h4" />
    </LineIcon>
  );
}

export function ImageFileIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m21 16-5-5-9 9" />
    </LineIcon>
  );
}

export function PdfFileIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5" />
      <path d="M9 17v-4h1.5a1.2 1.2 0 0 1 0 2.4H9" />
    </LineIcon>
  );
}

export function CodeFileIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m8 8-4 4 4 4" />
      <path d="m16 8 4 4-4 4" />
      <path d="m13.5 5-3 14" />
    </LineIcon>
  );
}

export function SaveIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M7 3v5h8V3" />
      <path d="M7 21v-7h10v7" />
    </LineIcon>
  );
}

export function FolderOpenIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1" />
      <path d="M3 7v10a2 2 0 0 0 2 2h12.5a2 2 0 0 0 1.9-1.4L21.5 11a1 1 0 0 0-1-1.3H7.8a2 2 0 0 0-1.9 1.4L3 19" />
    </LineIcon>
  );
}

export function DockBottomIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 16h10" />
    </LineIcon>
  );
}

export function DockTopIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 8h10" />
    </LineIcon>
  );
}

export function DockLeftIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M8 8v8" />
    </LineIcon>
  );
}

export function DockRightIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M16 8v8" />
    </LineIcon>
  );
}

export function StylusIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m15 4 5 5L9 20l-6 1 1-6Z" />
      <path d="m13 6 5 5" />
    </LineIcon>
  );
}

export function PageDeleteIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5" />
      <path d="M9.5 13.5h5" />
    </LineIcon>
  );
}

export function ClearBoardIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4 20h9" />
      <path d="m13.5 4.5 6 6-8 8H8l-4-4 .5-1.5Z" />
      <path d="m10 8 6 6" />
    </LineIcon>
  );
}

export function SlidersIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4 7h10" />
      <path d="M18 7h2" />
      <circle cx="16" cy="7" r="2" />
      <path d="M4 17h2" />
      <path d="M10 17h10" />
      <circle cx="8" cy="17" r="2" />
    </LineIcon>
  );
}

export function CenterIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3" />
      <path d="M12 18v3" />
      <path d="M3 12h3" />
      <path d="M18 12h3" />
    </LineIcon>
  );
}

export function ParabolaIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 4c1 10 3 15 7 15s6-5 7-15" />
    </LineIcon>
  );
}

export function SineIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 12c3-9 6-9 9 0s6 9 9 0" />
    </LineIcon>
  );
}

export function ExponentIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 20c9 0 13-3 15-15" />
    </LineIcon>
  );
}

export function SqrtIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 13c5-8 11-8 18-2" />
      <path d="M3 13c3 0 5 2 7 6" />
    </LineIcon>
  );
}

export function TranslateIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4 12h14" />
      <path d="m14 8 4 4-4 4" />
      <path d="M4 5v14" />
    </LineIcon>
  );
}

export function RotateIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M20 12a8 8 0 1 1-2.4-5.7" />
      <path d="M20 4v5h-5" />
    </LineIcon>
  );
}

export function ReflectIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 3v18" strokeDasharray="2 3" />
      <path d="M9 7 4 17h5Z" />
      <path d="m15 7 5 10h-5Z" />
    </LineIcon>
  );
}

export function DilateIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="4" y="12" width="8" height="8" rx="1" />
      <rect x="9" y="4" width="11" height="11" rx="1" />
    </LineIcon>
  );
}

export function WarningIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 4 2.5 20h19Z" />
      <path d="M12 10v4" />
      <path d="M12 17.2v.1" />
    </LineIcon>
  );
}

export function VideoIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m10 9.5 5 2.5-5 2.5Z" />
    </LineIcon>
  );
}

export function LinkIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </LineIcon>
  );
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M14 4h6v6" />
      <path d="M20 4 10 14" />
      <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
    </LineIcon>
  );
}

export function WifiOffIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m3 3 18 18" />
      <path d="M5 12.5a10 10 0 0 1 4.2-2.4" />
      <path d="M2 8.8a15 15 0 0 1 4.1-2.5" />
      <path d="M10 5.2a15 15 0 0 1 12 3.6" />
      <path d="M8.6 16a5 5 0 0 1 6.8-.4" />
      <path d="M12 20h.01" />
    </LineIcon>
  );
}

export function FractionIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 12h14" />
      <path d="M10 6h4" />
      <path d="M10 18h4" />
    </LineIcon>
  );
}

export function PowerIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m4 20 8-9" />
      <path d="m12 20-8-9" />
      <path d="M15.5 8a2 2 0 1 1 3.4 1.4L15.5 13H20" />
    </LineIcon>
  );
}

export function NRootIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m8 14 2.5 5L14 7h7" />
      <path d="M3.5 11.5V9m0 1a1.3 1.3 0 0 1 2.6.3v1.2" />
    </LineIcon>
  );
}

export function PlusMinusIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 4v8" />
      <path d="M8 8h8" />
      <path d="M8 16h8" />
      <path d="M6 20h12" />
    </LineIcon>
  );
}

export function IntegralIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M15.5 4.5a2 2 0 0 0-3.5 1.2v12.6a2 2 0 0 1-3.5 1.2" />
    </LineIcon>
  );
}

export function LimitIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m7 4 6 8" />
      <path d="m13 4-6 8" />
      <path d="M4 17h16" />
      <path d="m16.5 13.5 3.5 3.5-3.5 3.5" />
    </LineIcon>
  );
}

export function DerivativeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="9.5" cy="7" r="2.5" />
      <path d="M12 3.5V9.5" />
      <path d="M4 12h16" />
      <circle cx="9.5" cy="17" r="2.5" />
      <path d="M12 13.5V19.5" />
    </LineIcon>
  );
}

export function MatrixIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M8 4H5v16h3" />
      <path d="M16 4h3v16h-3" />
      <circle cx="10" cy="9" r="0.9" fill="currentColor" />
      <circle cx="14" cy="9" r="0.9" fill="currentColor" />
      <circle cx="10" cy="15" r="0.9" fill="currentColor" />
      <circle cx="14" cy="15" r="0.9" fill="currentColor" />
    </LineIcon>
  );
}

export function TrigIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 12c3-9 6-9 9 0s6 9 9 0" />
    </LineIcon>
  );
}

export function LogIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4 4v13" />
      <circle cx="10" cy="13" r="2.8" />
      <circle cx="17" cy="13" r="2.8" />
      <path d="M19.8 13v5.5a2 2 0 0 1-2 2H15" />
    </LineIcon>
  );
}
