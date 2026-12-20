import { GscSource } from "../types";
import { getProject } from "./project";

let cached: GscSource[] | undefined;

export function getBingSources(): GscSource[] {
  cached ??= load();
  return cached;
}

export function getBingSource(id: string): GscSource {
  const source = getBingSources().find((item) => item.id === id);
  if (!source) throw new Error(`Unknown Bing source "${id}".`);
  return source;
}

function load(): GscSource[] {
  const rows = getProject().bing;
  const sources = rows.map((row): GscSource => {
    if (typeof row !== "object" || row === null) throw new Error("Each Bing source must be an object.");
    const item = row as Record<string, unknown>;
    const required = (key: string): string => {
      if (typeof item[key] !== "string" || !(item[key] as string).trim()) throw new Error(`Bing source field "${key}" is required.`);
      return (item[key] as string).trim();
    };
    const siteUrl = required("siteUrl");
    if (!/^https?:\/\//.test(siteUrl)) throw new Error(`Bing siteUrl must start with http:// or https://: ${siteUrl}`);
    return {
      engine: "bing",
      id: required("id"),
      label: required("label"),
      siteUrl,
      type: required("type"),
      enabled: item.enabled === undefined ? true : item.enabled === true,
      brandQueryRegex: typeof item.brandQueryRegex === "string" ? item.brandQueryRegex : undefined,
    };
  });
  if (new Set(sources.map(({ id }) => id)).size !== sources.length) throw new Error("Bing source IDs must be unique.");
  return sources;
}
