import { useState } from "react";
import "./ResponsiveLogo.css";

const backgroundImage = "/__mockup/images/responsive-logo-background.png";

type Language = "en" | "my";

const copy = {
  en: {
    products: "Products",
    story: "Our story",
    order: "How to order",
    menu: "Open navigation",
    closeMenu: "Close navigation",
    language: "မြန်မာ",
    eyebrow: "Myanmar · thoughtfully selected",
    title: "Premium quality.\nA little closer to nature.",
    intro:
      "Discover the natural gifts of the world, thoughtfully gathered by DeeDo ZeeYo.",
    explore: "Explore products",
    howTo: "How to order",
    scroll: "Scroll to explore",
    collectionKicker: "01 — THE COLLECTION",
    collectionTitle: "Good things, chosen with care.",
    collectionBody:
      "Take your time finding what fits. Our collection is organized to make browsing feel simple and considered.",
    storyKicker: "02 — OUR STORY",
    storyTitle: "Nature first. Always.",
    storyBody:
      "DeeDo ZeeYo brings people closer to the gifts of nature through a thoughtful, welcoming way to explore cannabis.",
    orderKicker: "03 — HOW TO ORDER",
    orderTitle: "A simple way to find your way.",
    steps: [
      ["01", "Explore", "Browse the collection and find what feels right."],
      ["02", "Ask", "Reach out with questions before you decide."],
      ["03", "Arrange", "Choose a convenient way to complete your order."],
    ],
    returnTop: "Back to top",
  },
  my: {
    products: "ထုတ်ကုန်များ",
    story: "ကျွန်ုပ်တို့အကြောင်း",
    order: "မှာယူနည်း",
    menu: "လမ်းညွှန်ဖွင့်ရန်",
    closeMenu: "လမ်းညွှန်ပိတ်ရန်",
    language: "English",
    eyebrow: "မြန်မာနိုင်ငံ · စိတ်ရွေးချယ်ထားသည်",
    title: "အရည်အသွေးကောင်း။\nသဘာဝနှင့် ပိုမိုနီးကပ်စွာ။",
    intro:
      "DeeDo ZeeYo မှ သဘာဝလက်ဆောင်များကို ဂရုတစိုက် ရွေးချယ်ရှာဖွေလိုက်ပါ။",
    explore: "ထုတ်ကုန်များကို ကြည့်ရန်",
    howTo: "မှာယူနည်း",
    scroll: "ဆက်လက်ကြည့်ရှုရန်",
    collectionKicker: "၀၁ — စုစည်းမှု",
    collectionTitle: "ဂရုတစိုက် ရွေးချယ်ထားသော အရာများ။",
    collectionBody:
      "မိမိနှင့် သင့်တော်သည့်အရာကို အေးအေးဆေးဆေး ရှာဖွေပါ။ လွယ်ကူစွာ ကြည့်ရှုနိုင်ရန် စုစည်းထားပါသည်။",
    storyKicker: "၀၂ — ကျွန်ုပ်တို့အကြောင်း",
    storyTitle: "သဘာဝကို ဦးစားပေးပါသည်။",
    storyBody:
      "DeeDo ZeeYo သည် သဘာဝလက်ဆောင်များကို နွေးထွေးပြီး စိတ်ချမ်းသာဖွယ် နည်းလမ်းဖြင့် ရှာဖွေနိုင်ရန် ဖန်တီးထားပါသည်။",
    orderKicker: "၀၃ — မှာယူနည်း",
    orderTitle: "လွယ်ကူရှင်းလင်းသော လုပ်ငန်းစဉ်။",
    steps: [
      ["၀၁", "ရှာဖွေပါ", "စုစည်းမှုကို ကြည့်ရှုပြီး သင့်တော်သည်ကို ရွေးချယ်ပါ။"],
      ["၀၂", "မေးမြန်းပါ", "ဆုံးဖြတ်မီ သိလိုသည်များကို မေးမြန်းနိုင်ပါသည်။"],
      ["၀၃", "စီစဉ်ပါ", "အဆင်ပြေသော နည်းလမ်းဖြင့် မှာယူမှုကို ဆက်လက်စီစဉ်ပါ။"],
    ],
    returnTop: "အပေါ်သို့ ပြန်သွားရန်",
  },
} as const;

export function ResponsiveLogo() {
  const [language, setLanguage] = useState<Language>("en");
  const [menuOpen, setMenuOpen] = useState(false);
  const text = copy[language];

  const closeMenu = () => setMenuOpen(false);
  const toggleLanguage = () =>
    setLanguage((current) => (current === "en" ? "my" : "en"));

  return (
    <main className="dd-page">
      <header className="dd-header">
        <a className="dd-brand" href="#home" onClick={closeMenu}>
          <span className="dd-brand-mark" aria-hidden="true">
            D
          </span>
          <span>
            <strong>DeeDo ZeeYo</strong>
            <small>Natural gifts, thoughtfully found</small>
          </span>
        </a>

        <button
          className="dd-menu-toggle"
          type="button"
          aria-label={menuOpen ? text.closeMenu : text.menu}
          aria-expanded={menuOpen}
          aria-controls="dd-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className={menuOpen ? "dd-menu-line dd-menu-line-open" : "dd-menu-line"} />
          <span className={menuOpen ? "dd-menu-line dd-menu-line-open" : "dd-menu-line"} />
        </button>

        <nav
          id="dd-navigation"
          className={menuOpen ? "dd-navigation dd-navigation-open" : "dd-navigation"}
          aria-label="Main navigation"
        >
          <a href="#products" onClick={closeMenu}>
            {text.products}
          </a>
          <a href="#story" onClick={closeMenu}>
            {text.story}
          </a>
          <a href="#order" onClick={closeMenu}>
            {text.order}
          </a>
          <button
            className="dd-language-toggle"
            type="button"
            onClick={toggleLanguage}
            aria-label={`Switch language to ${text.language}`}
          >
            <span>{language === "en" ? "EN" : "MY"}</span>
            <span className="dd-language-divider">/</span>
            <span>{language === "en" ? "MY" : "EN"}</span>
          </button>
        </nav>

        <button
          className="dd-language-desktop"
          type="button"
          onClick={toggleLanguage}
          aria-label={`Switch language to ${text.language}`}
        >
          {language === "en" ? "EN / မြန်မာ" : "MY / English"}
        </button>
      </header>

      <section className="dd-hero" id="home" aria-labelledby="dd-hero-title">
        <img
          className="dd-hero-image"
          src={backgroundImage}
          alt=""
          aria-hidden="true"
        />
        <div className="dd-hero-scrim" aria-hidden="true" />
        <div className="dd-hero-content">
          <p className="dd-eyebrow">
            <span className="dd-eyebrow-dot" />
            {text.eyebrow}
          </p>
          <h1 id="dd-hero-title">
            {text.title.split("\n").map((line, index) => (
              <span key={`${language}-${index}`}>{line}</span>
            ))}
          </h1>
          <p className="dd-hero-intro">{text.intro}</p>
          <div className="dd-hero-actions">
            <a className="dd-button dd-button-primary" href="#products">
              {text.explore}
              <span aria-hidden="true">↗</span>
            </a>
            <a className="dd-button dd-button-secondary" href="#order">
              {text.howTo}
            </a>
          </div>
        </div>
        <a className="dd-scroll-hint" href="#products">
          <span className="dd-scroll-line" aria-hidden="true" />
          {text.scroll}
        </a>
        <span className="dd-hero-index" aria-hidden="true">
          01 / 03
        </span>
      </section>

      <section className="dd-collection" id="products">
        <div className="dd-section-label">
          <span>{text.collectionKicker}</span>
          <span className="dd-label-rule" />
        </div>
        <div className="dd-collection-layout">
          <h2>{text.collectionTitle}</h2>
          <div className="dd-collection-note">
            <p>{text.collectionBody}</p>
            <a href="#order" className="dd-text-link">
              {text.howTo}
              <span aria-hidden="true"> ↗</span>
            </a>
          </div>
        </div>
        <div className="dd-collection-ribbon" aria-hidden="true">
          <span>DEE DO ZEEYO</span>
          <span>·</span>
          <span>PREMIUM QUALITY</span>
          <span>·</span>
          <span>NATURAL GIFTS</span>
          <span>·</span>
          <span>DEE DO ZEEYO</span>
        </div>
      </section>

      <section className="dd-story" id="story">
        <div className="dd-story-emblem" aria-hidden="true">
          <div className="dd-story-orbit" />
          <span>DZ</span>
        </div>
        <div className="dd-story-copy">
          <div className="dd-section-label dd-section-label-light">
            <span>{text.storyKicker}</span>
            <span className="dd-label-rule" />
          </div>
          <h2>{text.storyTitle}</h2>
          <p>{text.storyBody}</p>
          <a href="#order" className="dd-button dd-button-outline">
            {text.howTo}
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>

      <section className="dd-order" id="order">
        <div className="dd-section-label">
          <span>{text.orderKicker}</span>
          <span className="dd-label-rule" />
        </div>
        <h2>{text.orderTitle}</h2>
        <div className="dd-order-steps">
          {text.steps.map(([number, title, description]) => (
            <article className="dd-order-step" key={number}>
              <span className="dd-step-number">{number}</span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <span className="dd-step-arrow" aria-hidden="true">
                ↘
              </span>
            </article>
          ))}
        </div>
        <a className="dd-button dd-button-primary dd-order-cta" href="#home">
          {text.explore}
          <span aria-hidden="true">↗</span>
        </a>
      </section>

      <footer className="dd-footer">
        <a className="dd-footer-brand" href="#home">
          DeeDo ZeeYo
        </a>
        <span>Enjoy the natural gifts of the world.</span>
        <a href="#home" className="dd-back-top">
          {text.returnTop} ↑
        </a>
      </footer>
    </main>
  );
}
