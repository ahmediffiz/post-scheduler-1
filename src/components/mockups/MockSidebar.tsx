import Image from "next/image";
import {
  LayoutDashboard,
  CalendarDays,
  PenSquare,
  ListOrdered,
  Bot,
  Zap,
  BarChart3,
  UsersRound,
  Code2,
  CreditCard,
  Share2,
  Settings,
} from "lucide-react";

/**
 * The exact same 12 nav items as the real dashboard sidebar
 * (src/components/dashboard/DashboardShell.tsx) so every landing-page
 * preview stays visually identical to the real product.
 */
export const MOCK_NAV_ITEMS = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Calendar", icon: CalendarDays },
  { label: "Compose", icon: PenSquare },
  { label: "Queue", icon: ListOrdered },
  { label: "AI Assistant", icon: Bot },
  { label: "Content Tools", icon: Zap },
  { label: "Analytics", icon: BarChart3 },
  { label: "Team", icon: UsersRound },
  { label: "Developer", icon: Code2 },
  { label: "Billing", icon: CreditCard },
  { label: "Channels", icon: Share2 },
  { label: "Settings", icon: Settings },
] as const;

export type MockNavLabel = (typeof MOCK_NAV_ITEMS)[number]["label"];

/**
 * Compact, non-interactive replica of the dashboard sidebar used purely
 * for visual previews on the marketing site. Icon-only on narrow
 * previews, expands to full labels at `sm:` and up so it never breaks
 * layout on small screens.
 */
export default function MockSidebar({
  activeItem = "Overview",
}: {
  activeItem?: MockNavLabel;
}) {
  return (
    <aside className="flex w-12 shrink-0 flex-col border-r border-white/[0.06] bg-surface-light sm:w-40">
      <div className="flex h-10 items-center justify-center gap-2 border-b border-white/[0.06] sm:justify-start sm:px-3">
        <Image
          src="/logo-icon.png"
          alt=""
          width={20}
          height={20}
          className="h-5 w-5 shrink-0 rounded-[6px]"
        />
        <span className="hidden text-xs font-bold text-white sm:inline">
          Scheduliz
        </span>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-hidden px-1.5 py-2 sm:px-2">
        {MOCK_NAV_ITEMS.map((item) => {
          const isActive = item.label === activeItem;
          return (
            <div
              key={item.label}
              className={`flex items-center justify-center gap-2 rounded-md px-0 py-1.5 sm:justify-start sm:px-2 ${
                isActive
                  ? "bg-primary-600/15 text-primary-400"
                  : "text-slate-500"
              }`}
              title={item.label}
            >
              <item.icon className="h-3 w-3 shrink-0" />
              <span className="hidden truncate text-[10px] font-medium sm:inline">
                {item.label}
              </span>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
