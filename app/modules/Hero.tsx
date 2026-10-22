import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Doodle } from "../components/Doodle";
import { Handwritten } from "../components/Handwritten";
import { arrow } from "../components/doodles";
import { Shepherd } from "../components/Shepherd";
import profile from "../content/profile.json";
import { withLinks } from "../lib/format";
import { Item, Reveal } from "../motion/Reveal";
import { siteConfig } from "../site.config";

// The opening animation plays once per page load, not again when coming
// back to the home page from a note.
let introPlayed = false;

// The dog drags the portrait in from the right by its bottom-left corner, in
// three tugs. Held by a corner, the portrait hangs tilted and swings a little
// with each tug, then drops level with a small overshoot when the dog lets go.
const DRAG = {
  x: ["75vw", "48vw", "51vw", "23vw", "26vw", "0vw", "0vw", "0vw"],
  rotate: [-6, -10, -5, -10, -5, -9, 2, 0],
  times: [0, 0.26, 0.33, 0.58, 0.65, 0.88, 0.95, 1],
};

export function Hero() {
  const [first, ...rest] = profile.name.split(" ");
  const [intro, setIntro] = useState(
    () => siteConfig.portraitIntro && siteConfig.portraitPet && !introPlayed,
  );
  const reduceMotion = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const endIntro = () => {
    introPlayed = true;
    setIntro(false);
  };
  return (
    <section id="top" className="hero">
      <Reveal preset={siteConfig.hero.motion} className="hero__text">
        {profile.kicker && <Item className="hero__kicker">{profile.kicker}</Item>}
        <Item>
          <h1 className="hero__name">
            {first} {profile.nickname && <span className="hero__nick">({profile.nickname})</span>}{" "}
            {rest.join(" ")}
          </h1>
        </Item>
        <Item>
          <p className="hero__bio">
            {withLinks(profile.bio, (text, _index, trailing) => (
              <>
                <strong>{text}</strong>
                {trailing}
              </>
            ))}
          </p>
          {/* A quieter line of its own, set apart from the introduction. */}
          {profile.bioNote && <p className="hero__note">{withLinks(profile.bioNote)}</p>}
        </Item>
        <Item>
          <ul aria-label="Research interests" className="chips">
            {profile.interests.map((interest) => (
              <li key={interest.label}>{interest.label}</li>
            ))}
          </ul>
        </Item>
        <Item className="hero__links">
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          {profile.links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </Item>
      </Reveal>

      <div className="portrait">
        <motion.div
          data-reveal
          className="portrait__rig"
          style={{ transformOrigin: "0% 100%" }} // it pivots on the corner the dog holds
          // Without the dog intro the portrait simply fades up into place.
          initial={intro ? { x: DRAG.x[0], rotate: DRAG.rotate[0] } : { opacity: 0, y: 14 }}
          animate={
            intro && !reduceMotion
              ? { x: DRAG.x, rotate: DRAG.rotate }
              : { x: "0vw", rotate: 0, opacity: 1, y: 0 }
          }
          transition={
            intro && !reduceMotion
              ? { duration: 2.7, delay: 0.3, times: DRAG.times, ease: "easeInOut" }
              : { duration: reduceMotion ? 0 : 0.8, delay: 0.25, ease: [0.22, 1, 0.36, 1] }
          }
          onAnimationComplete={endIntro}
        >
        {profile.portraitNote && (
          <div aria-hidden="true" className="portrait__note">
            <span>{profile.portraitNote}</span>
            <Doodle def={arrow} />
          </div>
        )}
        {profile.portrait && profile.portraitSketch ? (
          // Two-sided print: the photo on the front, the pixel-art dog on the
          // back. Clicking it turns it over.
          <button
            type="button"
            className="portrait__flip"
            aria-pressed={flipped}
            aria-label={flipped ? "Show the photo" : "Show the sketch"}
            onClick={() => setFlipped((f) => !f)}
          >
            <motion.span
              className="portrait__card"
              initial={false}
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 16 }}
            >
              <img className="portrait__frame" src={profile.portrait} alt={`Portrait of ${profile.name}`} />
              <img
                className="portrait__frame portrait__back"
                src={profile.portraitSketch}
                alt="A black German Shepherd in sunglasses, in pixel art"
              />
            </motion.span>
          </button>
        ) : profile.portrait ? (
          <img className="portrait__frame" src={profile.portrait} alt={`Portrait of ${profile.name}`} />
        ) : (
          <div className="portrait__frame portrait__frame--empty" role="img" aria-label="Portrait placeholder">
            Add a photo: set "portrait" in app/content/profile.json
          </div>
        )}
        {profile.motto.length > 0 && (
          // Written out under the portrait once it has been pulled into place.
          <Handwritten
            lines={profile.motto}
            signature={profile.mottoBy}
            wait={intro}
            className="portrait__motto"
          />
        )}
        {siteConfig.portraitPet && <Shepherd intro={intro} />}
        </motion.div>
      </div>
    </section>
  );
}
