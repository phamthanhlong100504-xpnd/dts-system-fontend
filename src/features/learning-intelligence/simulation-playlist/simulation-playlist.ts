import type { ScenarioActions, SimulationScenarioPage } from "@/features/simulations/simulation-learning-types";

export type SimulationReaction = "IN_WINDOW" | "EARLY" | "LATE" | "NO_RESPONSE" | "UNKNOWN";

interface SimulationOutcome {
  score: number;
  reaction: SimulationReaction;
  sync: "pending" | "applied" | "unavailable";
}

interface PlaylistItem {
  id: string;
  scenarioId: string;
  number: number;
  title: string;
  attemptId: string | null;
  outcome: SimulationOutcome | null;
}

export interface SimulationPlaylist {
  id: string;
  userId: string;
  licenseClass: string;
  title: string;
  bankVersion: string;
  scoringVersion: string;
  simulationEnabled: boolean;
  simulationReady: boolean;
  status: "active" | "finished" | "abandoned";
  items: readonly PlaylistItem[];
  currentItemId: string;
  canStart: boolean;
  canAdvance: boolean;
  canEnd: boolean;
  resultId?: string;
  playback?: {
    itemId: string;
    model: SimulationScenarioPage;
    actions: Pick<ScenarioActions, "start" | "respond" | "complete" | "heartbeat" | "interrupt" | "renewPlayback" | "reconcileResult">;
  };
}

export const simulationReactionLabels: Record<SimulationReaction, string> = {
  IN_WINDOW: "Phản ứng trong vùng chấm điểm",
  EARLY: "Phát hiện quá sớm",
  LATE: "Phát hiện quá muộn",
  NO_RESPONSE: "Không phản ứng",
  UNKNOWN: "Chưa xác định phản ứng",
};

export function currentSimulationItem(playlist: SimulationPlaylist) {
  return playlist.items.find(({ id }) => id === playlist.currentItemId);
}

export function validSimulationPlaylist(playlist: SimulationPlaylist) {
  if (!playlist.id || !playlist.userId || !playlist.licenseClass ||
      !playlist.bankVersion || !playlist.scoringVersion || !currentSimulationItem(playlist) ||
      new Set(playlist.items.map(({ id }) => id)).size !== playlist.items.length) return false;

  return playlist.items.every(({ id, scenarioId, attemptId, outcome }) => {
    if (!id || !scenarioId) return false;
    if (!outcome) return true;
    const { score, reaction } = outcome;
    return !!attemptId && Number.isInteger(score) && score >= 0 && score <= 5 &&
      Object.hasOwn(simulationReactionLabels, reaction) &&
      (reaction === "UNKNOWN" || (reaction === "IN_WINDOW" ? score > 0 : score === 0));
  });
}

export function canPlaySimulationPlaylist(playlist: SimulationPlaylist) {
  return playlist.status === "active" && playlist.simulationEnabled && playlist.simulationReady;
}

export function simulationPlaylistPlayback(playlist: SimulationPlaylist) {
  const { playback } = playlist;
  const item = currentSimulationItem(playlist);
  if (!canPlaySimulationPlaylist(playlist) || !playback || !item?.attemptId) return null;
  const { model, actions } = playback;
  if (playback.itemId !== item.id || model.scenario.id !== item.scenarioId ||
      model.scope.userId !== playlist.userId || model.scope.licenseClass !== playlist.licenseClass ||
      model.scope.bankVersion !== playlist.bankVersion || model.attemptId !== item.attemptId ||
      (model.result && (model.result.attemptId !== item.attemptId ||
        model.result.bankVersion !== playlist.bankVersion || model.result.scoringVersion !== playlist.scoringVersion)) ||
      (model.phase === "completed") !== Boolean(item.outcome) ||
      (item.outcome && !model.videoUrl)) return null;

  return {
    model: {
      ...model,
      policy: { ...model.policy, allowSeek: false },
      shortcuts: undefined,
    },
    actions: item.outcome ? { renewPlayback: actions.renewPlayback } : actions,
  };
}
