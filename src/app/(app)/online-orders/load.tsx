import { WebsiteError } from "@/lib/website/client";
import { loadView, website, type View } from "@/lib/website/view";
import { Message } from "./parts";

/** The orders, or the message to show instead of them. */
export async function load(): Promise<{ view: View; url: string } | { message: React.ReactNode }> {
  const site = website();
  if (!site) {
    return {
      message: (
        <Message title="The website is not connected yet">
          <p className="text-ink-muted">
            Make a key on the website under Settings, then add it to this software&apos;s settings in Vercel as{" "}
            <span className="font-mono">WEBSITE_ORDERS_KEY</span> and redeploy.
          </p>
        </Message>
      ),
    };
  }
  try {
    return { view: await loadView(site), url: site.url };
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
