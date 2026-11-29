import Link from "next/link";
import SubmitModal from "@/classic/SubmitModal";
import Skyline, { PHONE_SKYLINE, WIDE_SKYLINE } from "@/classic/Skyline";
import { buttonClass } from "@/components/ui/classes";

/**
 * The homepage's introduction for visitors (members know who we are). The association's own words, two ways in, and
 * the sticker's skyline standing on the black name band.
 */
export default function HomeIntro() {
  return (
    <section className="home-intro" aria-labelledby="home-intro-title">
      <div className="home-intro__text">
        <h1 id="home-intro-title" className="home-intro__lead">
          M.A. Mastatine is the Master Association in Maastricht for students interested in masts, towers and the
          infrastructure behind modern communication.
        </h1>
        <p className="home-intro__body">
          We are an international, non-profit student association, founded in Maastricht on 12 November 2026. We help
          students build a community and grow personally and professionally. Along the way, we explore the landscape
          around Maastricht, one mast at a time.
        </p>
        <p className="home-intro__welcome">Welcome. Have a look around.</p>
        <div className="home-intro__actions">
          <Link href="/login" className={buttonClass({ variant: "primary" }, "home-intro__btn")}>Join in</Link>
          <SubmitModal variant="hero" />
        </div>
      </div>

      <div className="home-intro__foot">
        <Skyline width={960} height={162} structures={WIDE_SKYLINE} className="home-intro__skyline home-intro__skyline--wide" />
        <Skyline width={425} height={84} structures={PHONE_SKYLINE} className="home-intro__skyline home-intro__skyline--phone" />
        <div className="home-intro__band">
          <span className="home-intro__name"><b>M.A.</b> MASTATINE</span>
          <span className="home-intro__meta">Maastricht · Est. 2026</span>
        </div>
      </div>
    </section>
  );
}
