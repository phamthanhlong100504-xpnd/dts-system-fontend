import { simulationSurfaces } from "@/features/simulations/components/simulation-presentation";

export const learningAccent = "text-[#0758d9] dark:text-[#a3c7ff]";

export const learningType = {
  pageTitle: "text-[24px] font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-[26px]",
  sectionTitle: "text-[18px] font-semibold leading-snug text-foreground",
  itemTitle: "text-[15.5px] font-semibold leading-snug text-foreground",
  body: "text-[14px] leading-[1.55] text-[#475467] dark:text-muted-foreground",
  label: `text-[12.5px] font-medium leading-5 ${learningAccent}`,
};

export const learningPanel = "rounded-[16px] border border-[#e5e9f2] bg-card p-4 sm:p-5 dark:border-border";

export const learningInset = "rounded-[11px] border border-[#e5e9f2]/70 bg-[#eef2f9]/45 dark:border-border/60 dark:bg-muted/25";

export const learningIcon =
  `inline-flex shrink-0 items-center justify-center rounded-[9px] bg-[#0758d9]/8 ${learningAccent} dark:bg-[#a3c7ff]/10`;

export const learningLink =
  `inline-flex min-h-10 items-center gap-1.5 rounded-md text-[13px] font-medium ${learningAccent} no-underline transition-colors hover:bg-[#0758d9]/6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0758d9]`;

// Follow the Practice hub's existing domain tab sizing and active color.
export const learningTab =
  "inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[11.5px] font-semibold no-underline transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#0758d9] focus-visible:ring-offset-2 min-[400px]:px-3 min-[400px]:text-[12px] lg:text-[12.5px]";

export const learningTabActive = "bg-[#0758d9] text-white shadow-[0_1px_3px_rgba(7,88,217,0.15)]";
export const learningTabInactive = "text-[#475467] hover:bg-white hover:text-[#0758d9] dark:text-muted-foreground dark:hover:bg-muted";


export const workspaceCard = `${simulationSurfaces.card} p-4 sm:p-5 dark:border-border dark:bg-card`;
export const workspaceInset = `${simulationSurfaces.inset} dark:border-border dark:bg-muted/25`;
export const workspaceIcon = "inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#e9edff] text-[#0758d9] dark:bg-[#a3c7ff]/10 dark:text-[#a3c7ff]";
export const workspaceSpacing = "space-y-[0.8cm]";
export const workspaceTextAction = `${learningLink} text-[14.5px] font-semibold hover:bg-transparent hover:underline hover:underline-offset-4`;
export const workspaceMeta = "text-[13.5px] font-medium leading-5 text-[#475467] dark:text-muted-foreground";
export const workspaceProgress = "block h-2 w-full appearance-none overflow-hidden rounded-full bg-[#e7eaf4] [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-[#2f6eea] [&::-moz-progress-bar]:bg-[#2f6eea] dark:bg-muted";

export const workspaceTitle = "text-[20px] font-semibold leading-[1.35] tracking-[-0.015em] text-[#0b1427] dark:text-foreground";
