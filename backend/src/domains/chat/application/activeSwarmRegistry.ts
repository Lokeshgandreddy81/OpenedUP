export type CancelAgentResult = "cancelled" | "not_running" | "not_found";

export interface ActiveSwarmRegistration {
  swarmId: string;
  userId: string;
  cancelAgent: (agentId: string) => CancelAgentResult;
}

const activeSwarms = new Map<string, ActiveSwarmRegistration>();

export function registerActiveSwarm(registration: ActiveSwarmRegistration): () => void {
  activeSwarms.set(registration.swarmId, registration);
  return () => {
    if (activeSwarms.get(registration.swarmId) === registration)
      activeSwarms.delete(registration.swarmId);
  };
}

export function cancelActiveSwarmAgent(
  userId: string,
  swarmId: string,
  agentId: string
): CancelAgentResult | null {
  const registration = activeSwarms.get(swarmId);
  if (!registration || registration.userId !== userId) return null;
  return registration.cancelAgent(agentId);
}
