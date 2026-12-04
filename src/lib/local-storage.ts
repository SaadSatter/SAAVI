import { mkdir, open, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { maxImportBytes, mergeDatasets, parseDataset } from "./dataset";
import { emptyDataset, type Dataset } from "./schema";
import type { TelemetryStorage } from "./storage";

const defaultDirectory = () => join(process.cwd(), ".studio-data");
const maxStoreBytes = 12 * maxImportBytes;

export class LocalTelemetryStorage implements TelemetryStorage {
  constructor(private readonly directory = defaultDirectory()) {}

  async read() {
    try {
      const file = await open(join(this.directory, "telemetry.json"), "r");
      try {
        if ((await file.stat()).size > maxStoreBytes) throw new Error("The local dataset exceeds its storage limit.");
        return parseDataset(JSON.parse(await file.readFile("utf8")));
      } finally {
        await file.close();
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyDataset;
      throw error;
    }
  }

  async import(incoming: Dataset) {
    await mkdir(this.directory, {recursive:true, mode:0o700});
    const lockPath = join(this.directory, "import.lock");
    const lock = await open(lockPath, "wx", 0o600).catch(error => {
      if (error.code === "EEXIST") throw new Error("Another import holds the local store lock. Retry once it finishes.");
      throw error;
    });
    const temporary = join(this.directory, `.${randomUUID()}.tmp`);
    try {
      const result = mergeDatasets(await this.read(), parseDataset(incoming));
      const stored = JSON.stringify(result.dataset);
      if (Buffer.byteLength(stored) > maxStoreBytes) throw new Error("The local dataset exceeds its storage limit.");
      const file = await open(temporary, "wx", 0o600);
      try {
        await file.writeFile(stored);
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(temporary, join(this.directory, "telemetry.json"));
      return result;
    } finally {
      await lock.close();
      await unlink(temporary).catch(() => {});
      await unlink(lockPath);
    }
  }
}

export async function readLocalDataset(): Promise<Dataset> {
  if (process.env.STUDIO_LOCAL_IMPORTS !== "1" || process.env.VERCEL) return emptyDataset;
  return new LocalTelemetryStorage().read();
}

export async function readArtifact(path: string) {
  const file = await open(path, "r");
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > maxImportBytes) throw new Error("Import requires a regular file of at most 2 MiB.");
    const buffer = Buffer.allocUnsafe(maxImportBytes + 1);
    let length = 0;
    while (length < buffer.length) {
      const {bytesRead} = await file.read(buffer, length, buffer.length - length);
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    if (length > maxImportBytes) throw new Error("Artifact exceeds the 2 MiB limit.");
    return buffer.toString("utf8",0,length);
  } finally {
    await file.close();
  }
}
