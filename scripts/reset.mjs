// Reset the demo workspace so a fresh `npm start` shows clean "new file" diffs.
// Removes the agent-generated outputs (safe: they are gitignored and regenerated).
import { rm } from "node:fs/promises";

for (const f of ["workspace/SUMMARY.md", "workspace/SUMMARY.html"]) {
  await rm(f, { force: true });
}
console.log("workspace reset — removed generated SUMMARY.md / SUMMARY.html");
