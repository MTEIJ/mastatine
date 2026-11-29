"use client";

import { useSyncExternalStore } from "react";
import { installStore, promptInstall } from "@/lib/pwa-client";
import { Button } from "@/components/ui/Button";
import { cardClass } from "@/components/ui/classes";

const noSubscription = () => () => {};

/**
 * The site moved from mastatine.nl to mastatine.com. An app installed from .nl still opens its start URL there, which
 * redirects to this page (with ?source=pwa) but outside the app's own window, since .com is another site. So a visit
 * here that is not standalone came from the old app: ask the person to install the app again from mastatine.com.
 */
export default function MovedAppNotice() {
  const { standalone, canPrompt, ios } = useSyncExternalStore(installStore.subscribe, installStore.getSnapshot, installStore.getServerSnapshot);
  // The server cannot see the display mode, so render on the client only: the new app must never flash this.
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);
  if (!hydrated || standalone) return null;

  return (
    <section aria-labelledby="moved-title" className={cardClass("setting-row mx-4 mb-4")}>
      <div className="setting-row__body">
        <h2 id="moved-title" className="setting-row__title">Mastatine moved to mastatine.com</h2>
        <p className="setting-row__text">
          The app on your home screen still uses the old address, so please install it again.{" "}
          {ios
            ? "Open mastatine.com in Safari, tap Share, then “Add to Home Screen”."
            : canPrompt
              ? "Tap Install."
              : "Open mastatine.com in your browser (menu, “Open in Chrome”), then choose “Install app”."}{" "}
          Then remove the old icon, and turn notifications on again under Account.
        </p>
      </div>
      {canPrompt && (
        <Button type="button" variant="primary" size="sm" onClick={() => void promptInstall()}>
          Install
        </Button>
      )}
    </section>
  );
}
