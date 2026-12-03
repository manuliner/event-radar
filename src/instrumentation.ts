export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startPeriodicScan } = await import("./lib/store");
    startPeriodicScan();
  }
}
