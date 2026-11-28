import type { CapabilityId } from "@charan-interiors/contracts";
import type { SwarmToolStatus } from "./swarmWorkspaceTools.js";

export interface EvidenceRecord {
  id: string;
  slotIndex: number;
  capabilityId: CapabilityId;
  toolName: string;
  sourceLabel: string;
  capturedAtOffsetMs: number;
  excerpt: string;
  status: SwarmToolStatus;
}

/** Run-local evidence source. Each specialist observation receives its own slot-bound ID. */
export class EvidenceLedger {
  private readonly recordsById = new Map<string, EvidenceRecord>();
  private readonly recordsBySlot = new Map<number, EvidenceRecord[]>();
  private readonly nextIndexBySlot = new Map<number, number>();

  constructor(
    private readonly startedAt: number,
    private readonly now: () => number = () => performance.now()
  ) {}

  register(record: Omit<EvidenceRecord, "id" | "capturedAtOffsetMs">): EvidenceRecord {
    const nextIndex = (this.nextIndexBySlot.get(record.slotIndex) ?? 0) + 1;
    this.nextIndexBySlot.set(record.slotIndex, nextIndex);
    const evidence: EvidenceRecord = {
      ...record,
      id: `ev_s${record.slotIndex}_${nextIndex}`,
      capturedAtOffsetMs: Math.max(0, this.now() - this.startedAt),
    };
    this.recordsById.set(evidence.id, evidence);
    const slotRecords = this.recordsBySlot.get(record.slotIndex) ?? [];
    slotRecords.push(evidence);
    this.recordsBySlot.set(record.slotIndex, slotRecords);
    return evidence;
  }

  get(id: string): EvidenceRecord | undefined {
    return this.recordsById.get(id);
  }

  forSlot(slotIndex: number): readonly EvidenceRecord[] {
    return this.recordsBySlot.get(slotIndex) ?? [];
  }
}
