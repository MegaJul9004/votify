export type NavKey =
  | "dashboard"
  | "news"
  | "create"
  | "social"
  | "messages"
  | "feedback"
  | "credits"
  | "profile";

export interface NavItem {
  key: NavKey;
  label: string;
  shortLabel: string;
  href: string;
  hidden?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", label: "Dashboard", shortLabel: "Start", href: "/" },
  { key: "news", label: "News", shortLabel: "News", href: "/news" },
  {
    key: "create",
    label: "Voting erstellen",
    shortLabel: "Erstellen",
    href: "/create",
  },
  {
    key: "social",
    label: "Soziales",
    shortLabel: "Freunde",
    href: "/social",
  },
  {
    key: "messages",
    label: "Nachrichten",
    shortLabel: "Chats",
    href: "/messages",
  },
  {
    key: "feedback",
    label: "Feedback",
    shortLabel: "Feedback",
    href: "/feedback",
  },
  {
    key: "credits",
    label: "Credits",
    shortLabel: "Credits",
    href: "/credits",
    hidden: true,
  },
  {
    key: "profile",
    label: "Profil / Einstellungen",
    shortLabel: "Profil",
    href: "/profile",
  },
];

export interface UserSummary {
  id: string;
  email: string | null;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return "V";
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}
