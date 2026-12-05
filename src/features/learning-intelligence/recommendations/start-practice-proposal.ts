import {
  isProposalExpired, isRecommendationContentValid, matchesRecommendation, recommendationId,
  type PracticeProposal, type RecommendationContext,
} from "./practice-recommendation";

type StartOutcome =
  | { status: "started"; executionId: string }
  | { status: "pending" | "expired" | "cancelled" | "unavailable" };

type ReconcileOutcome = StartOutcome | { status: "not-started" };
type StartRecord = { idempotencyKey: string; outcome?: StartOutcome };

// The confirmed transport owns mutations. The store must persist before the first POST.
type ProposalStartPort = {
  readRecord: (scopeKey: string) => StartRecord | undefined;
  writeRecord: (scopeKey: string, record: StartRecord) => void;
  start: (proposalId: string, idempotencyKey: string, context: RecommendationContext) => Promise<StartOutcome>;
  reconcile: (proposalId: string, idempotencyKey: string, context: RecommendationContext) => Promise<ReconcileOutcome>;
};

export function createProposalStarter(
  port: ProposalStartPort,
  createKey: () => string = () => crypto.randomUUID(),
  now: () => number = Date.now,
) {
  const inFlight = new Map<string, Promise<StartOutcome>>();

  async function resolve(
    proposalId: string,
    storageKey: string,
    proposal: PracticeProposal,
    current: RecommendationContext,
  ): Promise<StartOutcome> {
    try {
      const previous = port.readRecord(storageKey);
      if (previous?.outcome) return previous.outcome;
      const idempotencyKey = previous?.idempotencyKey ?? createKey();
      if (previous) {
        const reconciled = await port.reconcile(proposalId, idempotencyKey, current);
        if (reconciled.status !== "not-started") return recordOutcome(storageKey, idempotencyKey, reconciled);
      }
      if (isProposalExpired(proposal, now())) return { status: "expired" };
      if (!previous) port.writeRecord(storageKey, { idempotencyKey });
      const result = await port.start(proposalId, idempotencyKey, current);
      return recordOutcome(storageKey, idempotencyKey, result);
    } catch {
      return { status: "pending" };
    }
  }

  function recordOutcome(storageKey: string, idempotencyKey: string, result: StartOutcome): StartOutcome {
    if (result.status === "started" && !recommendationId(result.executionId)) return { status: "pending" };
    if (result.status !== "pending") port.writeRecord(storageKey, { idempotencyKey, outcome: result });
    return result;
  }

  return function startProposal(proposal: PracticeProposal, current: RecommendationContext): Promise<StartOutcome> {
    const id = recommendationId(proposal.id);
    if (!id || !matchesRecommendation(proposal.preview, current)) return Promise.resolve({ status: "unavailable" });

    const { validity } = proposal;
    if (validity.status === "consumed") {
      const executionId = recommendationId(validity.executionId);
      return Promise.resolve(executionId ? { status: "started", executionId } : { status: "unavailable" });
    }
    if (validity.status !== "ready") return Promise.resolve({ status: validity.status });
    if (!isRecommendationContentValid(proposal.preview)) return Promise.resolve({ status: "unavailable" });

    const { userId, licenseClass, domain } = current.scope;
    const key = JSON.stringify([userId, licenseClass, domain, current.releaseId, id]);
    const active = inFlight.get(key);
    if (active) return active;
    const operation = resolve(id, key, proposal, current).finally(() => inFlight.delete(key));
    inFlight.set(key, operation);
    return operation;
  };
}
