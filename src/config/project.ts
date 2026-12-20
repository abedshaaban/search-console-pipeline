import fs from "node:fs";
import path from "node:path";

export interface ProjectConfig {
  id: string;
  label: string;
  /** Folder that receives the `SEO/GSC` and `SEO/Bing` output trees. */
  outputPath: string;
  /** Service account JSON for this project. Falls back to GOOGLE_APPLICATION_CREDENTIALS. */
  googleCredentials?: string;
  /** Name of the env var holding this project's Bing key. Defaults to BING_WEBMASTER_API_KEY. */
  bingApiKeyEnv: string;
  google: unknown[];
  bing: unknown[];
  filePath: string;
}

const PROJECTS_DIR = "projects";
const EXAMPLE_FILE = "example.json";

let cached: ProjectConfig | undefined;

export function getProject(): ProjectConfig {
  cached ??= loadProject(resolveProjectFile());
  return cached;
}

/** Removes `--project <value>` so the remaining args can be parsed as before. */
export function stripProjectArg(args: string[]): string[] {
  const result: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--project") {
      index += 1;
      continue;
    }
    result.push(args[index]);
  }
  return result;
}

function resolveProjectFile(): string {
  const requested = readProjectArg() ?? process.env.SEARCH_CONSOLE_PROJECT?.trim();
  const projectsDir = path.resolve(process.cwd(), PROJECTS_DIR);

  if (requested) {
    const isPath = requested.endsWith(".json") || requested.includes(path.sep);
    const filePath = isPath
      ? path.resolve(process.cwd(), requested)
      : path.join(projectsDir, `${requested}.json`);
    if (!fs.existsSync(filePath)) {
      throw new Error(
        `Unknown project "${requested}": ${filePath} does not exist. Available projects: ${formatProjects(projectsDir)}`,
      );
    }
    return filePath;
  }

  const available = listProjects(projectsDir);
  if (available.length === 1) {
    return path.join(projectsDir, `${available[0]}.json`);
  }
  if (available.length === 0) {
    throw new Error(
      `No project configured. Copy ${PROJECTS_DIR}/${EXAMPLE_FILE} to ${PROJECTS_DIR}/<your-project>.json and fill it in.`,
    );
  }
  throw new Error(
    `Several projects are configured, so pass --project <id>. Available projects: ${available.join(", ")}`,
  );
}

function readProjectArg(): string | undefined {
  const index = process.argv.indexOf("--project");
  if (index === -1) {
    return undefined;
  }
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error("--project requires a value.");
  }
  return value;
}

function listProjects(projectsDir: string): string[] {
  if (!fs.existsSync(projectsDir)) {
    return [];
  }
  return fs
    .readdirSync(projectsDir)
    .filter((name) => name.endsWith(".json") && name !== EXAMPLE_FILE)
    .map((name) => name.slice(0, -".json".length))
    .sort();
}

function formatProjects(projectsDir: string): string {
  const available = listProjects(projectsDir);
  return available.length ? available.join(", ") : "none";
}

function loadProject(filePath: string): ProjectConfig {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new Error(
      `Could not read project config at ${filePath}. ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`Invalid project config at ${filePath}. Expected a JSON object.`);
  }

  const value = parsed as Record<string, unknown>;
  const id = path.basename(filePath, ".json");
  const outputPath = readString(value, "outputPath", filePath);
  if (!outputPath) {
    throw new Error(`Project config at ${filePath} needs an "outputPath".`);
  }
  if (!path.isAbsolute(outputPath)) {
    throw new Error(`"outputPath" in ${filePath} must be an absolute path: ${outputPath}`);
  }

  return {
    id,
    label: readString(value, "label", filePath) ?? id,
    outputPath,
    googleCredentials: readString(value, "googleCredentials", filePath),
    bingApiKeyEnv: readString(value, "bingApiKeyEnv", filePath) ?? "BING_WEBMASTER_API_KEY",
    google: readSources(value, "google", filePath),
    bing: readSources(value, "bing", filePath),
    filePath,
  };
}

function readString(value: Record<string, unknown>, key: string, filePath: string): string | undefined {
  const field = value[key];
  if (field === undefined || field === null) {
    return undefined;
  }
  if (typeof field !== "string") {
    throw new Error(`"${key}" in ${filePath} must be a string.`);
  }
  return field.trim() || undefined;
}

function readSources(value: Record<string, unknown>, key: string, filePath: string): unknown[] {
  const field = value[key];
  if (field === undefined) {
    return [];
  }
  if (!Array.isArray(field)) {
    throw new Error(`"${key}" in ${filePath} must be an array of sources.`);
  }
  return field;
}
