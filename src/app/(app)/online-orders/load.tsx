import { headers } from "next/headers";
import { WebsiteError } from "@/lib/website/client";
import { loadView, websiteUrl, type View } from "@/lib/website/view";
import { Message } from "./parts";

/**
 * The orders, or the message to show instead of them. There is nothing to set up:
 * Vercel hands the live software a short signed pass with every request, and the
 * website answers only that pass (src/lib/software/caller.ts there).
 */
export async function load(): Promise<{ view: View } | { message: React.ReactNode }> {
  const pass = (await headers()).get("x-vercel-oidc-token") ?? process.env.VERCEL_OIDC_TOKEN;
  try {
    if (!pass) throw new WebsiteError("Only the live software can read them, and this is another copy.");
    return { view: await loadView({ url: websiteUrl(), pass }) };
  } catch (e) {
    if (!(e instanceof WebsiteError)) throw e;
    return {
      message: (
        <Message title="The website orders can't be read right now">
          <p className="text-bad">{e.message}</p>
          <p className="text-ink-muted">The rest of the software works as usual.</p>
        </Message>
      ),
    };
  }
}
