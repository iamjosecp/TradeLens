export interface IngestionRun {
  id: number;
  source: string;
  datasetCode: string;
  structureVersion: string | null;
  sourceUpdatedAt: string | null;
  retrievedAt: string | null;
  status: string;
  recordsInserted: number;
  recordsUpdated: number;
  recordsQuarantined: number;
  errors: string[];
}
