import path from "node:path";
import dotenv from "dotenv";

export function loadWorkingDirEnvFiles() {
  dotenv.config({ path: path.join(process.cwd(), ".env.local"), override: false, quiet: true });
  dotenv.config({ path: path.join(process.cwd(), ".env"), override: false, quiet: true });
}
