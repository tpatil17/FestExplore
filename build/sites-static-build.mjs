import { spawn } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const nextBin = resolve(root, "node_modules", "next", "dist", "bin", "next");
const nextOutput = resolve(root, ".next");
const output = resolve(root, "out");
const dist = resolve(root, "dist");

await rm(nextOutput, { recursive: true, force: true });
await rm(output, { recursive: true, force: true });
await rm(dist, { recursive: true, force: true });

await new Promise((resolveBuild, rejectBuild) => {
  const child = spawn(process.execPath, [nextBin, "build", "--webpack"], {
    cwd: root,
    env: { ...process.env, SITES_STATIC_EXPORT: "1" },
    stdio: "inherit",
  });
  child.once("error", rejectBuild);
  child.once("exit", (code) => {
    if (code === 0) resolveBuild();
    else rejectBuild(new Error(`Sites build exited with code ${code ?? "unknown"}.`));
  });
});

await mkdir(resolve(dist, "client"), { recursive: true });
await mkdir(resolve(dist, "server"), { recursive: true });
await mkdir(resolve(dist, ".openai"), { recursive: true });
await cp(output, resolve(dist, "client"), { recursive: true });
await cp(resolve(root, "worker", "sites-static-worker.js"), resolve(dist, "server", "index.js"));
await cp(resolve(root, ".openai", "hosting.json"), resolve(dist, ".openai", "hosting.json"));

console.log("Sites bundle created in dist/.");
