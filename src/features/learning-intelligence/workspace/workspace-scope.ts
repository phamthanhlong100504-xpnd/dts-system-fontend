export type LearningDomain = "theory" | "simulation";

export interface LearningScope {
  userId: string;
  licenseClass: string;
  domain: LearningDomain;
}

export const learningWorkspaceKey = ["learning-workspace"] as const;

export function learningScopeKey({ userId, licenseClass, domain }: LearningScope) {
  return [...learningWorkspaceKey, userId, licenseClass, domain] as const;
}

export function normalizeLearningLicense(licenseClass: string | null | undefined) {
  return licenseClass?.trim().toUpperCase() || null;
}

export function simulationAvailability(license: {
  simulationEnabled?: boolean;
  simulationReady?: boolean;
  simulationBankVersion?: string | null;
}) {
  if (license.simulationEnabled === false) return "unsupported";
  if (license.simulationEnabled !== true) return "unknown";
  if (license.simulationReady === true && license.simulationBankVersion?.trim()) {
    return "ready";
  }
  return "not-ready";
}
