// Loads .env the way Next.js would, then runs the Go migration command.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
const { status } = spawnSync("go", ["run", "./cmd/migrate"], { stdio: "inherit" });
process.exit(status ?? 1);
