import { fail, ok } from "@/lib/server/http";
import { logoutCurrentSession } from "@/lib/server/auth";

export async function POST() {
  try {
    await logoutCurrentSession();
    return ok({ loggedOut: true });
  } catch (error) {
    return fail(error);
  }
}
