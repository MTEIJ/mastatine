import Markdown from "@/components/Markdown";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import AppFrame from "@/components/ui/AppFrame";
import { formatParticipants, getActivity, getParticipants, subscribeState } from "@/lib/activities";
import { isCommitteeMember } from "@/lib/committees";
import { displayName } from "@/lib/committees";
import { formatDateTime, formatDayMonth, formatTime, zonedDay } from "@/lib/datetime";
import { getMembership } from "@/lib/membership";
import { hasDisplayName } from "@/lib/profile";
import { getSession } from "@/lib/session";
import { formatAdjustment, formatEuro, parseSignupGroups, priceLabel, tallyByGroup } from "@/lib/signup-options";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { CheckIcon } from "@/components/ui/icons";
import { getInstances } from "@/lib/plugin-instances";
import { getWaitlistInfo } from "@/lib/waitlist";
import { resolvePlugin } from "@/plugins/registry";
import { joinWaitlist, leaveWaitlist, removeParticipant, unsubscribe, updateParticipantChoices } from "../actions";
import MessageParticipantsForm from "../MessageParticipantsForm";
import SubscribeForm from "../SubscribeForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Field";
import { buttonClass, cardClass, labelClass } from "@/components/ui/classes";

export const metadata: Metadata = { title: "Activity" };

const NOT_SUBSCRIBABLE: Record<string, string> = {
  full: "This activity is full",
  "not-yet": "Subscription has not opened yet",
  closed: "Subscription is closed",
};

const CHIP = "rounded-full bg-soft px-3 py-1 text-sm font-bold";

export const instant = false;

export default async function ActivityPage(props: { params: Promise<{ id: string }> }) {
  // Public: anyone can read an activity, only subscribing (and the member list) needs an account.
  const session = await getSession();
  const user = session?.user ?? null;
  const { id } = await props.params;
  const activity = /^[0-9a-f-]{36}$/i.test(id) ? await getActivity(id, user?.id ?? null) : null;
  const canManage = activity && user ? await isCommitteeMember(user, activity.committee_id) : false;
  const { isMember } = await getMembership();
  if (!activity || (!activity.is_visible && !canManage) || (activity.members_only && !isMember)) notFound();

  const needsName = !!user && !hasDisplayName(user.name);
  const groups = parseSignupGroups(activity.signup_options);
  const state = subscribeState(activity);
  const participants = user ? await getParticipants(activity.id) : [];
  const tally = tallyByGroup(participants.map((p) => p.choices));
  const columns = tally.map((t) => t.group);
  const waitlist = await getWaitlistInfo(activity.id, user?.id ?? null);
  const pluginInstances = await getInstances(activity.id, { onlyEnabled: true });
  const pluginViewer = { userId: user?.id ?? null, isManager: canManage };
  const canUnsubscribe = activity.allow_unsubscribe && activity.starts_at > new Date();

  const spotsLeft = activity.subscription_limit === null ? null : Math.max(0, activity.subscription_limit - activity.participants);
  const endsSameDay = activity.ends_at !== null && zonedDay(activity.ends_at) === zonedDay(activity.starts_at);
  const when =
    `${formatDayMonth(activity.starts_at)} · ${formatTime(activity.starts_at)}` +
    (activity.ends_at ? ` to ${endsSameDay ? formatTime(activity.ends_at) : formatDateTime(activity.ends_at)}` : "");

  // The facts that matter at a glance are in the summary card; the rest is secondary.
  const details: [string, string][] = [
    ["Subscribing", `${activity.subscription_opens_at ? formatDateTime(activity.subscription_opens_at) : "now"} to ${formatDateTime(activity.subscription_closes_at ?? activity.starts_at)}`],
    ["Unsubscribe allowed", activity.allow_unsubscribe ? "Yes" : "No"],
  ];

  const poster = activity.poster_url && (
    <Image
      src={activity.poster_url}
      alt={`Poster for ${activity.name}`}
      width={800}
      height={1000}
      sizes="(max-width: 1024px) 100vw, 352px"
      className="h-auto w-full rounded-md"
    />
  );

  return (
    <AppFrame title={activity.name}>
      {!activity.is_visible && <p className="mb-4 rounded-md bg-soft px-4 py-3 text-sm">This activity is hidden from the activity list.</p>}
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:gap-8">
        <div className="space-y-5">
          {/* 1. What and when */}
          <section className={cardClass("p-5 sm:p-6")}>
            <p className="text-sm font-extrabold uppercase tracking-wide text-accent-text">{activity.committee_name}</p>
            <p className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">{when}</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {activity.members_only && <li className={`${CHIP} !bg-navy !text-white`}>Members only</li>}
              {activity.location && <li className={CHIP}>{activity.location}</li>}
              <li className={CHIP}>{priceLabel(activity.cost_cents, groups)}</li>
              <li className={CHIP}>
                {formatParticipants(activity)} going{spotsLeft !== null && spotsLeft > 0 && spotsLeft <= 5 ? ` · ${spotsLeft} left` : ""}
              </li>
            </ul>
          </section>

          {/* 2. Join: straight after the facts, so nobody has to scroll to find it */}
          <section id="join" aria-label="Join this activity" className="scroll-mt-4 space-y-3">
            {activity.subscribed && activity.my_price_cents !== null && (
              <p className="rounded-md bg-soft px-4 py-3 text-sm">
                {(activity.my_choices ?? []).length > 0 && <>Your choices: <strong>{(activity.my_choices ?? []).map((c) => c.choice).join(", ")}</strong>. </>}
                Your price: <strong>{activity.my_price_cents === 0 ? "For free" : formatEuro(activity.my_price_cents)}</strong>.
              </p>
            )}
            {activity.subscribed ? (
              <div role="status" className="space-y-3 rounded-md bg-success/10 p-4">
                <p className="flex items-center gap-2 font-extrabold text-success"><CheckIcon /> You are going</p>
                {canUnsubscribe ? (
                  <form action={unsubscribe}>
                    <input type="hidden" name="id" value={activity.id} />
                    <ConfirmButton message={`Unsubscribe from ${activity.name}?`} className={buttonClass({ variant: "secondary", size: "sm" })}>Unsubscribe</ConfirmButton>
                  </form>
                ) : (
                  <p className="text-sm text-muted">You cannot unsubscribe from this activity. Contact the organisers if your plans change.</p>
                )}
              </div>
            ) : state === "open" && !user ? (
              <>
              {groups.length > 0 && (
                <Card className="space-y-2 p-4 text-sm">
                  <p className="font-bold">When you subscribe you choose</p>
                  <ul className="space-y-1">
                    {groups.map((g) => (
                      <li key={g.id}>
                        <strong>{g.label}:</strong>{" "}
                        {g.choices.map((c) => `${c.label}${c.price_cents !== 0 ? ` (${formatAdjustment(c.price_cents)})` : ""}`).join(", ")}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <Link href={`/login?next=${encodeURIComponent(`/mastapps/activities/${activity.id}`)}`} className={buttonClass({ variant: "primary" }, "w-full py-3 text-base")}>
                Sign in to join
              </Link>
              </>
            ) : state === "open" && needsName ? (
              <Link href={`/account/name?next=${encodeURIComponent(`/mastapps/activities/${activity.id}`)}`} className={buttonClass({ variant: "primary" }, "w-full py-3 text-base")}>
                Choose a display name to join
              </Link>
            ) : state === "open" ? (
              <SubscribeForm id={activity.id} groups={groups} />
            ) : state === "full" && user && !needsName ? (
              <div className="space-y-3 rounded-md bg-soft p-4">
                <p className="font-extrabold">This activity is full</p>
                {waitlist.onList ? (
                  <>
                    <p className="text-sm">You are on the waitlist{waitlist.position ? ` (place ${waitlist.position})` : ""}. We email you when a spot opens.</p>
                    <form action={leaveWaitlist}>
                      <input type="hidden" name="id" value={activity.id} />
                      <Button variant="secondary" size="sm" type="submit">Leave the waitlist</Button>
                    </form>
                  </>
                ) : (
                  <form action={joinWaitlist} className="space-y-2">
                    <input type="hidden" name="id" value={activity.id} />
                    <p className="text-sm text-muted">Join the waitlist and we email you if someone drops out{waitlist.total > 0 ? ` (${waitlist.total} waiting)` : ""}.</p>
                    <Button variant="primary" className="w-full" type="submit">Join the waitlist</Button>
                  </form>
                )}
              </div>
            ) : (
              <Button variant="secondary" className="w-full" type="button" disabled>{NOT_SUBSCRIBABLE[state]}</Button>
            )}
            {waitlist.onList && state === "open" && !activity.subscribed && (
              <p role="status" className="rounded-md bg-accent/10 px-4 py-3 text-sm font-bold">A spot is open and you are on the waitlist. Join now before someone else does.</p>
            )}
            <p className="text-xs text-muted">
              By subscribing you are expected at the activity. If you are unable to join, please contact the organising committee or the board.
              If you do not cancel in time, you may still be invoiced the participants&apos; fee or a fine.
            </p>
          </section>

          {/* 3. About it */}
          {activity.description && <Card className="p-5 sm:p-6"><Markdown large>{activity.description}</Markdown></Card>}

          {/* The poster sits in the side column on large screens, and inline here on phones */}
          {poster && <div className="lg:hidden">{poster}</div>}

          {/* 4. The small print */}
          <dl className={cardClass("grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 p-5 text-sm sm:p-6")}>
            {details.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="font-bold text-muted">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          {pluginInstances.map((instance) => {
            const resolved = resolvePlugin(instance);
            const Section = resolved?.plugin.ActivitySection;
            if (!resolved || !Section) return null;
            return <Section key={instance.id} instance={instance} config={resolved.config} viewer={pluginViewer} />;
          })}

          {user && (
            <details className={cardClass("p-4")}>
              <summary className="cursor-pointer font-bold">Who is going ({participants.length})</summary>
              {canManage && tally.length > 0 && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {tally.map((t) => (
                    <section key={t.group} className="rounded-md border border-line bg-soft p-3">
                      <h3 className="text-sm font-bold text-muted">{t.group}</h3>
                      <ul className="mt-1.5 space-y-1 text-sm">
                        {t.choices.map((c) => (
                          <li key={c.choice} className="flex items-baseline justify-between gap-3">
                            <span>{c.choice}</span>
                            <span className="font-extrabold tabular-nums">{c.count}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
              {participants.length === 0 ? (
                <p className="mt-3 text-muted">Nobody yet.</p>
              ) : canManage ? (
                <div className="table-wrap mt-4">
                  <table className="table table-stack">
                    <thead>
                      <tr>
                        <th>Name</th>
                        {columns.map((group) => <th key={group}>{group}</th>)}
                        <th className="text-right">Price</th>
                        <th className="text-right">Manage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {participants.map((p) => (
                        <tr key={p.id}>
                          <td data-primary className="font-medium wrap-anywhere">{displayName(p)}</td>
                          {columns.map((group) => <td key={group} data-label={group}>{p.choices.find((c) => c.group === group)?.choice ?? "–"}</td>)}
                          <td data-label="Price" className="whitespace-nowrap text-right tabular-nums">{p.price_cents !== null ? formatEuro(p.price_cents) : "–"}</td>
                          <td data-label="Manage">
                            <div className="flex flex-wrap items-start gap-2 md:justify-end">
                              {groups.length > 0 && (
                                <details className="group">
                                  <summary className={buttonClass({ variant: "secondary", size: "sm" }, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>Change choices</summary>
                                  <form action={updateParticipantChoices} className="mt-2 w-64 max-w-full space-y-2 rounded-md bg-soft p-3 text-left">
                                    <input type="hidden" name="id" value={activity.id} />
                                    <input type="hidden" name="user_id" value={p.id} />
                                    {groups.map((g) => (
                                      <label key={g.id} className="block text-sm">
                                        <span className={labelClass()}>{g.label}</span>
                                        <Select name={`opt_${g.id}`} defaultValue={g.choices.find((c) => c.label === p.choices.find((x) => x.group === g.label)?.choice)?.id ?? ""} required={g.required}>
                                          {!g.required && <option value="">None</option>}
                                          {g.choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                                        </Select>
                                      </label>
                                    ))}
                                    <Button variant="secondary" size="sm" type="submit">Save choices</Button>
                                  </form>
                                </details>
                              )}
                              <form action={removeParticipant}>
                                <input type="hidden" name="id" value={activity.id} />
                                <input type="hidden" name="user_id" value={p.id} />
                                <ConfirmButton message={`Unsubscribe ${displayName(p)} from ${activity.name}?`} className={buttonClass({ variant: "secondary", size: "sm" })}>Unsubscribe</ConfirmButton>
                              </form>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ul className="mt-3 columns-2 gap-6 sm:columns-3">
                  {participants.map((p) => <li key={p.id} className="break-inside-avoid py-0.5">{displayName(p)}</li>)}
                </ul>
              )}
            </details>
          )}

          {canManage && participants.length > 0 && <MessageParticipantsForm id={activity.id} going={participants.length} />}
          {canManage && waitlist.total > 0 && <p className="text-sm text-muted">{waitlist.total} on the waitlist.</p>}

          <div className="flex flex-wrap gap-3">
            <Link href="/mastapps/activities" className={buttonClass({ variant: "secondary" })}>All activities</Link>
            {activity.is_visible && (
              <a href={`/mastapps/activities/${activity.id}/event.ics`} download className={buttonClass({ variant: "secondary" })}>Add to calendar</a>
            )}
            {canManage && <Link href={`/mastapps/activities/${activity.id}/edit`} className={buttonClass({ variant: "secondary" })}>Edit</Link>}
            {canManage && <Link href={`/mastapps/activities/${activity.id}/plugins`} className={buttonClass({ variant: "secondary" })}>Plugins</Link>}
          </div>
        </div>

        {poster && <div className="hidden lg:block">{poster}</div>}
      </div>
    </AppFrame>
  );
}
