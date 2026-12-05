"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, BookOpen, Video } from "lucide-react";
import { RequireAuth } from "@/components/require-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { learningStyles as simulationStyles } from "@/features/simulations/components/learning-ui";
import simulationTextStyles from "@/features/simulations/components/simulation-text-layout.module.css";
import { useWorkspaceIdentity, useWorkspaceLicense } from "./use-workspace";
import {
  normalizeLearningLicense,
  simulationAvailability,
} from "./workspace-scope";
import { learningSections, learningWorkspaceHref, readLearningLocation } from "./learning-navigation";
import { LiveRecommendation } from "../recommendations/live-recommendation";
import { RecommendationPreviewView } from "../recommendations/recommendation-preview";
import { readRecommendationRequest, recommendationReturn } from "../recommendations/recommendation-navigation";
import { recommendationId } from "../recommendations/practice-recommendation";
import { useLearningProfile } from "../profile/use-learning-profile";
import { LearningProfileView } from "../profile/learning-profile-view";
import { learningProfileHref, readProfileFilters } from "../profile/profile-navigation";
import { RecentLearningExecution } from "../execution/recent-learning-execution";
import { LearningOverview } from "./learning-overview";
import type { StudyScheduleSource } from "../study-schedule/study-schedule-source";
import { fullStudySchedule, theoryStudySchedule } from "../study-schedule/study-schedule-api";
import { StudyScheduleSection } from "../study-schedule/study-schedule-section";
import {
  learningAccent,
  learningTab,
  learningTabActive,
  learningTabInactive,
  learningType,
  workspaceTitle,
} from "./learning-presentation";

type WorkspaceRoutes = {
  profileRoute?: { skillId?: string };
  recommendationRoute?: { proposalId?: string };
  scheduleSource?: StudyScheduleSource;
};

export function LearningWorkspace({ profileRoute, recommendationRoute, scheduleSource }: WorkspaceRoutes = {}) {
  const userId = useAuthStore((state) => state.user?.id);

  return (
    <RequireAuth>
      <div className="font-dts">
        <div className="px-[1cm] pt-3">
          <WorkspaceBackLink skillDetail={profileRoute?.skillId !== undefined} recommendation={Boolean(recommendationRoute)} />
        </div>
        <section className="mx-auto w-full max-w-[1240px] space-y-4 px-6 pb-14 pt-1 lg:px-8">
          {userId ? (
            <LearningLicenseGate key={userId} userId={userId} profileRoute={profileRoute} recommendationRoute={recommendationRoute} scheduleSource={scheduleSource} />
          ) : (
            <WorkspaceStatus title="Chưa xác nhận được tài khoản">
              <Button asChild variant="outline"><Link href="/login">Đăng nhập</Link></Button>
            </WorkspaceStatus>
          )}
        </section>
      </div>
    </RequireAuth>
  );
}

function WorkspaceBackLink({ skillDetail, recommendation }: { skillDetail: boolean; recommendation: boolean }) {
  const params = useSearchParams();
  const domain = params.get("domain") === "simulation" ? "simulation" : "theory";

  const back = recommendation ? recommendationReturn(params, domain)
    : skillDetail ? { href: learningProfileHref(domain, readProfileFilters(params)), label: "Quay lại hồ sơ năng lực" }
      : { href: "/practice", label: "Quay lại ôn luyện" };

  return (
    <Link className={simulationStyles.back} href={back.href}>
      <ArrowLeft className="size-4" aria-hidden="true" />
      {back.label}
    </Link>
  );
}

function LearningLicenseGate({ userId, profileRoute, recommendationRoute, scheduleSource }: { userId: string } & WorkspaceRoutes) {
  const router = useRouter();
  const storedLicense = useAuthStore((state) => state.user?.selectedLicenseClass);
  const identity = useWorkspaceIdentity(userId, storedLicense === undefined);
  const licenseClass = storedLicense === undefined
    ? identity.data
    : normalizeLearningLicense(storedLicense);

  useEffect(() => {
    if (licenseClass === null) router.replace("/");
  }, [licenseClass, router]);

  if (storedLicense === undefined && identity.isError) {
    return (
      <WorkspaceStatus title="Không tải được hạng bằng lái" retry={() => void identity.refetch()} />
    );
  }

  if (licenseClass === undefined) return <WorkspaceLoading />;
  if (licenseClass === null) return null;

  return (
    <WorkspaceOverview key={JSON.stringify([userId, licenseClass])} userId={userId} licenseClass={licenseClass} profileRoute={profileRoute} recommendationRoute={recommendationRoute} scheduleSource={scheduleSource} />
  );
}

function WorkspaceOverview({ userId, licenseClass, profileRoute, recommendationRoute, scheduleSource }: {
  userId: string;
  licenseClass: string;
} & WorkspaceRoutes) {
  const searchParams = useSearchParams();
  // Practice's catalog is shared between domains for the same license.
  const license = useWorkspaceLicense({ userId, licenseClass, domain: "theory" });

  const simulation = license.data ? simulationAvailability(license.data) : "unsupported";
  const showSimulation = simulation === "ready" || simulation === "not-ready";
  const location = readLearningLocation(searchParams, showSimulation);
  const { domain } = location;
  const section = profileRoute ? "profile" : location.section;
  const profileScope = { userId, licenseClass, domain };
  const profile = useLearningProfile(profileScope, Boolean(license.data) && !recommendationRoute &&
    (section === "overview" || section === "profile"));
  const source = scheduleSource ?? (showSimulation ? fullStudySchedule : theoryStudySchedule);

  if (license.isPending) return <WorkspaceLoading />;
  if (license.isError) {
    return <WorkspaceStatus title="Không thể tải thông tin ôn luyện" retry={() => void license.refetch()} />;
  }
  if (!license.data) {
    return <WorkspaceStatus title="Chưa có thông tin ôn luyện cho hạng bằng lái này" />;
  }

  if (recommendationRoute) {
    const domain = searchParams.get("domain") === "simulation" ? "simulation" : "theory";
    const request = readRecommendationRequest(searchParams);
    const malformedProposal = recommendationRoute.proposalId !== undefined &&
      !recommendationId(recommendationRoute.proposalId);
    const status = !request || malformedProposal ? "unavailable"
      : domain === "simulation" && simulation === "unsupported" ? "unsupported"
        : domain === "simulation" && simulation === "not-ready" ? "not-ready" : "unavailable";

    const scope = { userId, licenseClass, domain } as const;
    return (
      <>
        <div className={cn(simulationTextStyles.headingDescription, simulationTextStyles.pageIntro)}>
          <h1 className={workspaceTitle}>Bài luyện đề xuất</h1>
          <p className={cn(simulationStyles.body, "text-[#596579] dark:text-muted-foreground")}>
            Hạng {licenseClass} · {domain === "simulation" ? "Mô phỏng tình huống" : "Lý thuyết sát hạch"}
          </p>
        </div>
        {request && !malformedProposal && status === "unavailable"
          ? <LiveRecommendation key={JSON.stringify([scope, request, recommendationRoute.proposalId])}
              scope={scope} request={request} proposalId={recommendationRoute.proposalId} />
          : <RecommendationPreviewView scope={scope} request={request} state={{ kind: status }} />}
      </>
    );
  }

  const reviewFilter = searchParams.get("filter");
  const capability = { simulationEnabled: showSimulation, simulationReady: simulation === "ready" };
  const skillId = profileRoute?.skillId;
  const unsupportedSkillDomain = skillId !== undefined && searchParams.get("domain") === "simulation" && !showSimulation;
  const showDomainControl = showSimulation && skillId === undefined && (section === "overview" || section === "profile");
  const title = skillId !== undefined ? "Chi tiết kỹ năng" :
    section === "profile" ? "Hồ sơ năng lực" : section === "plan" ? "Kế hoạch học tập"
      : section === "reviews" ? "Lịch ôn tập" : "Trung tâm học tập AI";

  if (unsupportedSkillDomain) {
    return <WorkspaceStatus title="Hạng đang chọn chưa có hồ sơ kỹ năng mô phỏng." />;
  }

  return (
    <>
      <div className={skillId === undefined ? "flex flex-wrap items-center justify-between gap-x-5 gap-y-3" : "sr-only"}>
        <div className={cn(simulationTextStyles.headingDescription, simulationTextStyles.pageIntro)}>
          <h1 className={workspaceTitle}>{title}</h1>
          <p className={cn(simulationStyles.body, "text-[#596579] dark:text-muted-foreground")}>
            Hạng {licenseClass} · {section === "reviews" ? "Ôn lại kiến thức và kỹ năng đúng thời điểm."
              : section === "plan" ? "Học tập theo mục tiêu và năng lực của bạn."
                : section === "profile" ? domain === "simulation"
                  ? "Theo dõi kết quả luyện tập và kỹ năng nhận diện nguy hiểm."
                  : "Theo dõi kết quả học tập và nhận biết kỹ năng cần luyện thêm."
                : domain === "simulation" ? "Luyện tập theo năng lực nhận diện nguy hiểm của bạn."
                  : "Học tập theo năng lực và mục tiêu của bạn."}
          </p>
        </div>
        {showDomainControl && (
          <nav aria-label="Nội dung học" className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-[11px] border border-[#e1e5ed] bg-[#eef0f8] p-1 dark:border-border dark:bg-muted/35">
            {([
              ["theory", "Lý thuyết sát hạch", BookOpen],
              ["simulation", "Mô phỏng tình huống", Video],
            ] as const).map(([value, label, Icon]) => (
              <Link
                key={value}
                href={learningWorkspaceHref(value, section)}
                scroll={false}
                aria-current={domain === value ? "page" : undefined}
                className={cn(
                  learningTab,
                  domain === value ? learningTabActive : learningTabInactive,
                )}
              >
                <Icon className="hidden size-3.5 shrink-0 min-[400px]:block" strokeWidth={1.7} aria-hidden="true" />
                {label}
              </Link>
            ))}
          </nav>
        )}
      </div>

      <nav aria-label="Các mục học tập AI" className="flex gap-4 overflow-x-auto border-b border-[#e1e5ed] sm:gap-6 dark:border-border">
        {learningSections.map(({ id, label }) => (
          <Link
            key={id}
            href={learningWorkspaceHref(domain, id)}
            scroll={false}
            aria-current={section === id ? "page" : undefined}
            className={cn(
              simulationStyles.body,
              "inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 no-underline transition-colors focus-visible:outline-2 focus-visible:outline-[#0758d9] focus-visible:-outline-offset-2",
              section === id
                ? cn(learningAccent, "border-[#0758d9] font-semibold dark:border-[#a3c7ff]")
                : cn("border-transparent text-[#475467] dark:text-muted-foreground", "hover:text-[#0758d9] dark:hover:text-[#a3c7ff]"),
            )}
          >
            {label}
          </Link>
        ))}
      </nav>

      {section === "overview" ? (
        <LearningOverview domain={domain} scope={{ userId, licenseClass }} capability={capability}
          source={source} profileState={profile} resume={<RecentLearningExecution scope={profileScope} />} />
      ) : section === "profile" ? (
        <LearningProfileView
          scope={{ userId, licenseClass, domain }}
          filters={readProfileFilters(searchParams)}
          skillId={skillId}
          state={profile}
        />
      ) : (
        <StudyScheduleSection section={section} source={source} scope={{ userId, licenseClass }}
          capability={capability} resume={<RecentLearningExecution scope={profileScope} />}
          reviewFilter={reviewFilter === "theory" || (reviewFilter === "simulation" && showSimulation) ? reviewFilter : "all"} />
      )}
    </>
  );
}

function WorkspaceLoading() {
  return (
    <div className="space-y-3">
      <h1 className={learningType.pageTitle}>Trung tâm học tập AI</h1>
      <div role="status" className="space-y-3">
        <span className="sr-only">Đang tải thông tin học tập</span>
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-28 w-full" />
      </div>
    </div>
  );
}

function WorkspaceStatus({ title, retry, children }: {
  title: string;
  retry?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <>
      <h1 className={learningType.pageTitle}>Trung tâm học tập AI</h1>
      <Card>
        <CardHeader><CardTitle role="heading" aria-level={2}>{title}</CardTitle></CardHeader>
        {(retry || children) && (
          <CardContent>
            {retry && <Button variant="outline" onClick={retry}>Thử lại</Button>}
            {children}
          </CardContent>
        )}
      </Card>
    </>
  );
}
