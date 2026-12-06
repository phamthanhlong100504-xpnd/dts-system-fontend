export interface AppNavigationItem {
  label: string;
  href: string;
  match: (pathname: string) => boolean;
}

export const APP_NAVIGATION: AppNavigationItem[] = [
  {
    label: "Ôn luyện",
    href: "/practice",
    match: (pathname) => pathname.startsWith("/practice"),
  },
  {
    label: "AI Đề xuất",
    href: "/adaptive-learning",
    match: (pathname) => pathname.startsWith("/adaptive-learning"),
  },
  {
    label: "Trợ lý AI",
    href: "/ai-assistant",
    match: (pathname) => pathname.startsWith("/ai-assistant"),
  },
  {
    label: "Tiến độ",
    href: "/progress",
    match: (pathname) => pathname.startsWith("/progress"),
  },
  {
    label: "Kết quả",
    href: "/results",
    match: (pathname) => pathname.startsWith("/results"),
  },
];