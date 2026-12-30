import { currentUser, googleEnabled } from "@/server/auth";
import { wishlistIds } from "@/server/visitor";
import { cartCount } from "@/server/actions/store";

/** Personal details for the header. Kept out of the pages themselves so that those can stay static. */
export async function GET() {
  const user = await currentUser();
  return Response.json({ signedIn: !!user, google: googleEnabled, name: user?.name ?? null, staff: user?.role === "STAFF", wishlist: await wishlistIds(), cart: await cartCount() }, { headers: { "Cache-Control": "private, no-store" } });
}
