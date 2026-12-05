import {
  canPlaySimulationPlaylist,
  currentSimulationItem,
  validSimulationPlaylist,
  type SimulationPlaylist,
} from "./simulation-playlist";

type PlaylistCommand = { kind: "start" | "advance" | "end"; itemId: string };

interface PlaylistSource {
  execute: (command: PlaylistCommand & { operationId: string }) => Promise<SimulationPlaylist>;
  read: () => Promise<SimulationPlaylist>;
}

export interface SimulationPlaylistState {
  phase: "ready" | "pending" | "unconfirmed";
  playlist: SimulationPlaylist;
}

function follows(previous: SimulationPlaylist, next: SimulationPlaylist) {
  if (!validSimulationPlaylist(next) || previous.id !== next.id || previous.userId !== next.userId ||
      previous.licenseClass !== next.licenseClass || previous.bankVersion !== next.bankVersion ||
      previous.scoringVersion !== next.scoringVersion ||
      (previous.status !== "active" && previous.status !== next.status) || previous.items.length !== next.items.length ||
      previous.status !== "active" && previous.status !== next.status) return false;

  const oldIndex = previous.items.findIndex(({ id }) => id === previous.currentItemId);
  const newIndex = next.items.findIndex(({ id }) => id === next.currentItemId);
  if (newIndex < oldIndex || next.items.slice(oldIndex, newIndex).some(({ outcome }) => !outcome)) return false;

  return previous.items.every((item, index) => {
    const candidate = next.items[index];
    return candidate.id === item.id && candidate.scenarioId === item.scenarioId &&
      (!item.attemptId || item.attemptId === candidate.attemptId) &&
      (!item.outcome || (item.outcome.score === candidate.outcome?.score &&
        item.outcome.reaction === candidate.outcome.reaction &&
        (item.outcome.sync !== "applied" || candidate.outcome.sync === "applied")));
  });
}

export function createSimulationPlaylistController(initial: SimulationPlaylist, source: PlaylistSource) {
  if (!validSimulationPlaylist(initial)) throw new Error("Invalid simulation playlist");

  let state: SimulationPlaylistState = { phase: "ready", playlist: initial };
  const listeners = new Set<() => void>();

  function update(phase: SimulationPlaylistState["phase"], playlist = state.playlist) {
    state = { phase, playlist };
    listeners.forEach((listener) => listener());
  }

  async function request(load: () => Promise<SimulationPlaylist>) {
    update("pending");
    try {
      const next = await load();
      if (!follows(state.playlist, next)) throw new Error("Invalid simulation playlist transition");
      update("ready", next);
    } catch {
      update("unconfirmed");
    }
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async execute(kind: PlaylistCommand["kind"]) {
      const { playlist, phase } = state;
      const item = currentSimulationItem(playlist);
      if (phase !== "ready" || !item || !canPlaySimulationPlaylist(playlist)) return;

      const allowed = {
        start: playlist.canStart && !item.attemptId,
        advance: playlist.canAdvance && !!item.outcome && playlist.items.at(-1)?.id !== item.id,
        end: playlist.canEnd,
      };
      if (!allowed[kind]) return;

      const operationId = JSON.stringify([playlist.id, item.id, kind]);
      await request(() => source.execute({ kind, itemId: item.id, operationId }));
    },
    // Apply a fresh read from the current Practice attempt without remounting the player.
    applyPlaybackSnapshot(next: SimulationPlaylist) {
      const { playlist, phase } = state;
      if (phase !== "ready" || next.currentItemId !== playlist.currentItemId ||
          !currentSimulationItem(playlist)?.attemptId || !follows(playlist, next)) return false;
      update("ready", next);
      return true;
    },
    async refresh() {
      if (state.phase !== "pending") await request(() => source.read());
    },
  };
}

export type SimulationPlaylistController = ReturnType<typeof createSimulationPlaylistController>;
