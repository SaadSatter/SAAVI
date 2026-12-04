import type { Dataset } from "./schema";
import type { mergeDatasets } from "./dataset";

export interface TelemetryStorage {
  read(): Promise<Dataset>;
  import(incoming: Dataset): Promise<ReturnType<typeof mergeDatasets>>;
}
