# Search Console Pipeline

CLI that pulls Google Search Console and Bing Webmaster Tools data for several projects. Read `README.md` for commands and output layout.

- One file per project in `projects/<id>.json` (git-ignored; `projects/example.json` is the committed template). It lists the project's Google and Bing sites and `outputPath`, the folder that receives `SEO/GSC/` and `SEO/Bing/`.
- To serve a new project, add a project file. Do not hard-code a project anywhere in `src/`.
- Output is written into each project's own folder, never into this repository.
- Pick the project with `--project <id>` on every command once there is more than one project file.
- `.env` holds API keys and `projects/*.json` hold credential paths and property details. Do not print, copy or commit them.
- To bring a project up to date, run `pnpm run sync -- --project <id>`. It pulls from the last stored day until now for both engines; add `--dry-run` to see the date ranges first.
- `sync`, `gsc:pull` and `bing:pull` call the live APIs and write into the project's output folder. `gsc:verify` and `bing:verify` only check access.
