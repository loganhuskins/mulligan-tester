// Validate configuration at startup. The weekly refresh never delays the first request.
export async function register(): Promise<void> {
  if (process.env["NEXT_RUNTIME"] === "nodejs") {
    const { getConfig } = await import("./lib/env.ts");
    const config = getConfig();
    if (config.refreshMetagame) {
      const { scheduleMetagameRefresh } = await import("./features/practice/refresh-metagame");
      scheduleMetagameRefresh(config.databasePath + ".metagame");
    }
  }
}
