import { toast } from "sonner";

const MESSAGES: Record<string, string> = {
  "permission-denied": "The database did not allow this change.",
  "unavailable": "No connection. Check the internet and try again.",
};

/** What to tell the admin about an error: our own message, or a plain one for a Firebase code. */
export function errorText(error: unknown): string {
  const code = String((error as { code?: string })?.code || "").replace("firestore/", "");
  return MESSAGES[code] || (error instanceof Error ? error.message : "Something went wrong. Try again.");
}

/** Runs a change and says how it went. True when it worked. */
export async function run(change: () => Promise<unknown>, done: string): Promise<boolean> {
  try {
    await change();
    toast.success(done);
    return true;
  } catch (error) {
    console.error(error);
    toast.error(errorText(error));
    return false;
  }
}
