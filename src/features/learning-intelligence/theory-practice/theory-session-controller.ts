import {
  canSendTheoryCommand,
  confirmsTheoryCommand,
  keepsLockedTheoryOrder,
  theorySessionMatches,
  validTheorySession,
  type TheoryCommand,
  type TheorySession,
  type TheorySessionIdentity,
} from "./theory-session";

// A Practice adapter must confirm the outcome of this exact command before clearing it.
type PendingCommand = {
  identity: TheorySessionIdentity;
  revision: string;
  operationId: string;
  command: TheoryCommand;
};

type CommandResponse =
  | { status: "confirmed"; session: TheorySession }
  | { status: "rejected"; session: TheorySession }
  | { status: "pending" };

type TheoryPracticePort = {
  send: (command: PendingCommand) => Promise<CommandResponse>;
  reconcile: (command: PendingCommand) => Promise<CommandResponse>;
};

export type TheoryControllerState =
  | { phase: "unavailable" }
  | { phase: "ready"; session: TheorySession; rejected?: boolean }
  | { phase: "busy" | "unconfirmed"; session: TheorySession; pending: PendingCommand };

export function createTheorySessionController(
  initial: TheorySession,
  identity: TheorySessionIdentity,
  port: TheoryPracticePort,
  isScopeCurrent: () => boolean,
  newOperationId: () => string = () => crypto.randomUUID(),
) {
  let state: TheoryControllerState = validTheorySession(initial) && theorySessionMatches(initial, identity) && isScopeCurrent()
    ? { phase: "ready", session: initial }
    : { phase: "unavailable" };
  const listeners = new Set<() => void>();

  function update(next: TheoryControllerState) {
    state = next;
    for (const listener of listeners) listener();
  }

  async function resolve(
    session: TheorySession,
    pending: PendingCommand,
    work: (command: PendingCommand) => Promise<CommandResponse>,
  ) {
    if (!isScopeCurrent()) {
      update({ phase: "unavailable" });
      return;
    }

    update({ phase: "busy", session, pending });
    let outcome: CommandResponse;
    try {
      outcome = await work(pending);
    } catch {
      outcome = { status: "pending" };
    }

    if (!isScopeCurrent()) {
      update({ phase: "unavailable" });
    } else if (outcome.status === "pending") {
      update({ phase: "unconfirmed", session, pending });
    } else if (!theorySessionMatches(outcome.session, identity) ||
      !validTheorySession(outcome.session) || !keepsLockedTheoryOrder(session, outcome.session)) {
      update({ phase: "unavailable" });
    } else if (outcome.status === "confirmed" && !confirmsTheoryCommand(outcome.session, pending.command)) {
      update({ phase: "unconfirmed", session, pending });
    } else {
      update({ phase: "ready", session: outcome.session, rejected: outcome.status === "rejected" });
    }
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async execute(command: TheoryCommand) {
      if (state.phase !== "ready" || !canSendTheoryCommand(state.session, command)) return;
      const pending = { identity, revision: state.session.revision, operationId: newOperationId(), command };
      await resolve(state.session, pending, port.send);
    },
    async check() {
      if (state.phase !== "unconfirmed") return;
      await resolve(state.session, state.pending, port.reconcile);
    },
  };
}

export type TheorySessionController = ReturnType<typeof createTheorySessionController>;
