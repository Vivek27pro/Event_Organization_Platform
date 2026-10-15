import { runReminders } from "../src/features/notifications/reminders";

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error("❌ Refusing to run dev-run-reminders in production environment!");
    process.exit(1);
  }

  console.log("⏰ Running reminders & retention cleanup job (local dev mode)...");
  const startTime = Date.now();
  const summary = await runReminders();
  const duration = Date.now() - startTime;

  console.log("\n✅ Reminders Job Completed in", duration, "ms");
  console.log("-----------------------------------------");
  console.log("Processed Reminders:");
  console.log(`  • Event starts tomorrow: ${summary.processed.eventTomorrowCount}`);
  console.log(`  • Tasks due soon:        ${summary.processed.taskDueSoonCount}`);
  console.log(`  • Tasks overdue:         ${summary.processed.taskOverdueCount}`);
  console.log(`  • Vendor due soon:       ${summary.processed.vendorDueSoonCount}`);
  console.log(`  • Vendor overdue:        ${summary.processed.vendorOverdueCount}`);
  console.log(`  • Form responses digest: ${summary.processed.formDigestCount}`);
  console.log("\nRetention Cleaned:");
  console.log(`  • Read notifications (>90d): ${summary.cleaned.readNotificationsDeleted}`);
  console.log(`  • Old notifications (>180d):  ${summary.cleaned.oldNotificationsDeleted}`);
  console.log(`  • Expired ticket tokens:      ${summary.cleaned.expiredTokensDeleted}`);
  console.log("-----------------------------------------");
}

main().catch((err) => {
  console.error("❌ Error running reminders:", err);
  process.exit(1);
});
