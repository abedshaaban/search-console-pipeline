import { main as pullBing } from "./bingCli";
import { main as pullGoogle } from "./cli";
import { getBingSources } from "./config/bingSources";
import { loadStorageConfig } from "./config/env";
import { getProject, stripProjectArg } from "./config/project";
import { getGscSources } from "./config/sources";
import { listStoredDailyDates } from "./storage/yearlyDatasets";
import { GscSource } from "./types";

/** Days pulled for a source that has no stored data yet. */
const FIRST_RUN_DAYS = 28;

interface EngineSync {
  name: "google" | "bing";
  label: string;
  storageDir: "GSC" | "Bing";
  /**
   * Days re-pulled before the last stored day. Bing publishes weekly, so days
   * stored as empty can gain rows later; Google is settled once the lookback has passed.
   */
  overlapDays: number;
  sources: () => GscSource[];
  pull: (argv: string[]) => Promise<void>;
}

const ENGINES: EngineSync[] = [
  { name: "google", label: "Google", storageDir: "GSC", overlapDays: 0, sources: getGscSources, pull: pullGoogle },
  { name: "bing", label: "Bing", storageDir: "Bing", overlapDays: 14, sources: getBingSources, pull: pullBing },
];

async function main(): Promise<void> {
  try {
    const options = parseOptions(stripProjectArg(process.argv.slice(2)));
    const project = getProject();
    const config = loadStorageConfig();
    const to = addDays(today(), -config.defaultLookbackDays);
    console.log(`Syncing ${project.label} up to ${to}${options.dryRun ? " (dry run)" : ""}`);

    for (const engine of ENGINES) {
      if (options.engine && options.engine !== engine.name) continue;
      const sources = engine.sources().filter((source) => source.enabled);
      if (sources.length === 0) {
        console.log(`${engine.label}: no enabled sources, skipped.`);
        continue;
      }

      const starts = sources.map((source) => {
        const stored = listStoredDailyDates(config.obsidianVaultPath, source.id, engine.storageDir);
        const last = stored[stored.length - 1];
        console.log(`  ${engine.label} ${source.id}: last stored day ${last ?? "none"}`);
        return last ? addDays(last, 1 - engine.overlapDays) : addDays(to, -(FIRST_RUN_DAYS - 1));
      });
      const from = starts.sort()[0];
      if (from > to) {
        console.log(`${engine.label}: already up to date.`);
        continue;
      }

      console.log(`${engine.label}: pulling ${from} to ${to} for ${sources.length} source(s).`);
      if (!options.dryRun) {
        await engine.pull(["--all", "--from", from, "--to", to]);
      }
    }
  } catch (error) {
    console.error("Sync failed.");
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

function parseOptions(args: string[]): { dryRun: boolean; engine?: "google" | "bing" } {
  let dryRun = false;
  let engine: "google" | "bing" | undefined;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--") continue;
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--engine") {
      const value = args[index + 1];
      if (value !== "google" && value !== "bing") {
        throw new Error("--engine must be google or bing.");
      }
      engine = value;
      index += 1;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return { dryRun, engine };
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateValue: string, days: number): string {
  const date = new Date(`${dateValue}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

void main();
