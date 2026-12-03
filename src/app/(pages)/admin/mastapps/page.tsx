import ShapeIcon from "@/components/ui/ShapeIcon";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Card";
import { cardClass } from "@/components/ui/classes";
import { getApps } from "@/content/apps";
import { listHiddenApps } from "@/lib/mastapp-visibility";
import { requireAdmin } from "@/lib/session";
import { setAppHidden } from "./actions";

export const instant = false;

const NOTICES: Record<string, { text: string; tone: "ok" | "bad" }> = {
  hidden: { text: "App hidden. Members no longer see it; you still do, marked Hidden.", tone: "ok" },
  shown: { text: "App visible again for everyone it is meant for.", tone: "ok" },
  invalid: { text: "That app cannot be hidden.", tone: "bad" },
};

const when = (d: Date) => new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default async function MastAppsAdminPage(props: { searchParams: Promise<{ notice?: string }> }) {
  // Layouts do not re-run on client navigation, so each admin page checks the role itself.
  await requireAdmin();
  const { notice } = await props.searchParams;
  const hidden = new Map((await listHiddenApps()).map((a) => [a.slug, a]));
  const message = notice ? NOTICES[notice] : undefined;

  return (
    <div className="max-w-3xl space-y-5">
      {message && (
        <p role="status" className={`rounded-md px-4 py-3 text-sm ${message.tone === "ok" ? "bg-accent-soft text-accent-text" : "bg-danger/10 text-danger"}`}>
          {message.text}
        </p>
      )}

      <p className="text-sm text-muted">
        Hide an app that is not ready yet. A hidden app has no tile on the MastApps page, its links leave the menu, footer and app tab bar, and its pages are not found for anyone but admins.
        Admins still see it, marked <strong>Hidden</strong>, so you can keep trying it out. Nothing is deleted: show it again and it is back as
        it was.
      </p>

      <ul className="space-y-2">
        {getApps().map((app) => {
          const h = hidden.get(app.slug);
          return (
            <li key={app.slug} className={cardClass("flex flex-wrap items-center gap-3 p-3")}>
              <ShapeIcon shape={app.shape} tone={app.tone}>{app.icon}</ShapeIcon>
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {app.name}
                  {h && <Badge className="ml-2">Hidden</Badge>}
                </p>
                <p className="text-xs text-muted">{h ? `Hidden by ${h.hidden_by_name} on ${when(h.hidden_at)}` : app.description}</p>
              </div>
              <form action={setAppHidden}>
                <input type="hidden" name="slug" value={app.slug} />
                <input type="hidden" name="hide" value={h ? "0" : "1"} />
                <Button type="submit" variant={h ? "primary" : "secondary"} size="sm" aria-label={`${h ? "Show" : "Hide"} ${app.name}`}>
                  {h ? "Show" : "Hide"}
                </Button>
              </form>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
