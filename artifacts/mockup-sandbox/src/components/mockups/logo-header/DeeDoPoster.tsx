import { useState } from "react";
import "./DeeDoPoster.css";

const logoImage = "/__mockup/images/deedozeeyo-logo.jpg";

export function DeeDoPoster() {
  const [language, setLanguage] = useState<"en" | "my">("en");
  const [menuOpen, setMenuOpen] = useState(false);

  const copy = language === "en"
    ? {
        products: "Products",
        about: "Our story",
        order: "How to order",
        eyebrow: "Nature, in its finest form",
        tagline: "Enjoy the natural gifts of the world",
        bottomLeft: "A little closer to nature",
        bottomRight: "Est. in Myanmar",
        nextTitle: "Good things grow with care.",
        nextBody: "Explore the collection, learn our story, or find the simplest way to order.",
      }
    : {
        products: "ထုတ်ကုန်များ",
        about: "ကျွန်ုပ်တို့အကြောင်း",
        order: "မှာယူနည်း",
        eyebrow: "သဘာဝတရား၏ အကောင်းဆုံး",
        tagline: "ကမ္ဘာ့သဘာဝလက်ဆောင်များကို ခံစားပါ",
        bottomLeft: "သဘာဝတရားနှင့် ပိုမိုနီးကပ်စွာ",
        bottomRight: "မြန်မာနိုင်ငံ",
        nextTitle: "ကောင်းမွန်သောအရာများသည် ဂရုစိုက်မှုဖြင့် ကြီးထွားလာသည်။",
        nextBody: "ထုတ်ကုန်များကို လေ့လာပါ၊ ကျွန်ုပ်တို့၏အကြောင်းကို ဖတ်ရှုပါ၊ သို့မဟုတ် မှာယူရန် အလွယ်ဆုံးနည်းလမ်းကို ရှာဖွေပါ။",
      };

  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="ddp-root">
      <section className="ddp-poster" id="top" aria-label="DeeDo ZeeYo brand poster">
        <header className="ddp-header">
          <a className="ddp-wordmark" href="#top" aria-label="DeeDo ZeeYo home" onClick={closeMenu}>
            <img src={logoImage} alt="" />
            <span>DeeDo ZeeYo</span>
          </a>
          <button
            className="ddp-menu-toggle"
            type="button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
          </button>
          <nav className={`ddp-nav${menuOpen ? " ddp-nav-open" : ""}`} aria-label="Main navigation">
            <a href="#products" onClick={closeMenu}>{copy.products}</a>
            <a href="#story" onClick={closeMenu}>{copy.about}</a>
            <a href="#order" onClick={closeMenu}>{copy.order}</a>
            <button
              type="button"
              className="ddp-language"
              aria-label={`Switch language to ${language === "en" ? "Myanmar" : "English"}`}
              onClick={() => setLanguage((current) => current === "en" ? "my" : "en")}
            >
              <span className={language === "en" ? "ddp-lang-active" : "ddp-lang-muted"}>EN</span>
              <span aria-hidden="true">/</span>
              <span className={language === "my" ? "ddp-lang-active" : "ddp-lang-muted"}>MY</span>
            </button>
          </nav>
        </header>

        <div className="ddp-center">
          <div className="ddp-orbit" aria-hidden="true" />
          <div className="ddp-copy">
            <p className="ddp-eyebrow">{copy.eyebrow}</p>
            <div className="ddp-emblem">
              <img src={logoImage} alt="DeeDo ZeeYo emblem" />
            </div>
            <h1 className="ddp-title"><span>DeeDo</span><span>ZeeYo</span></h1>
            <p className="ddp-tagline">{copy.tagline}</p>
          </div>
        </div>

        <footer className="ddp-bottom">
          <p>{copy.bottomLeft}</p>
          <p className="ddp-bottom-mark">{copy.bottomRight}</p>
        </footer>
      </section>

      <section className="ddp-next" id="products">
        <div className="ddp-next-inner">
          <h2 id="story">{copy.nextTitle}</h2>
          <p id="order">{copy.nextBody}</p>
        </div>
      </section>
    </main>
  );
}
