"use client";

/* eslint-disable @next/next/no-img-element */
import Construction from "./Construction";
import FieldShowcase, { featured } from "./FieldShowcase";
import { Cormorant_Garamond, DM_Sans } from "next/font/google";
import Curtain from "./Curtain";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Heart,
  Search,
  ShoppingBag,
  X,
  Menu,
  Plus,
} from "lucide-react";
import "./drop.css";

import {
  collection,
  edits,
  colors,
  price,
  photo,
  productUrl,
  type Tone,
} from "./collection";
import { beginProductTransition } from "./product-transition";
import Catalog from "./Catalog";
import { useRouter } from "next/navigation";
type Line = { index: number; tone: Tone; size: string };
const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: "500",
  style: ["normal", "italic"],
  variable: "--field-display",
  display: "swap",
});
const textFace = DM_Sans({
  subsets: ["latin"],
  variable: "--field-text",
  display: "swap",
});
const outfit = [1, 4];
const help = [
  [
    "How do I choose a fit?",
    "Our boxy tees are cut wide through the body. Compare the chest width of a tee you own with the size guide on the product page before ordering.",
  ],
  [
    "What will delivery cost?",
    "This collection is a preview. Delivery costs will be shown at checkout when ordering opens.",
  ],
  [
    "Where can I track or return an order?",
    "For existing orders, open your order history to track delivery or request a return on eligible items. Preview pieces cannot be ordered.",
  ],
];

import Garment from "./Garment";
export default function Drop({
  standalone = false,
  shop = false,
  product = -1,
  edit = "",
  initialTone = "",
  initialSearch = "",
}: {
  standalone?: boolean;
  shop?: boolean;
  product?: number;
  edit?: string;
  initialTone?: string;
  initialSearch?: string;
}) {
  const router = useRouter();
  const [tones, setTones] = useState(() =>
    collection.map((p, i) =>
      i === product && p.tones.includes(initialTone as Tone)
        ? (initialTone as Tone)
        : p.tones[0],
    ),
  );
  const [panel, setPanel] = useState("");
  const [chosen, choose] = useState(0);
  const [size, setSize] = useState("");
  const [query, search] = useState("");
  const [saved, save] = useState<number[]>([]);
  const [bag, setBag] = useState<Line[]>([]);
  const [progress, setProgress] = useState(0);
  const [revealed, reveal] = useState(shop);
  const [dismissed, dismiss] = useState(shop);

  useEffect(() => {
    if (shop) return;
    let stopped = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const files = [
      "atelier",
      "stripe",
      "look",
      ...[...outfit, ...featured].map((i) => collection[i].id),
    ];
    let count = 0;
    const assets = files.map((name) => {
      const image = new Image();
      image.src = photo(name);
      return image
        .decode()
        .catch(() => undefined)
        .then(() => {
          if (!stopped) setProgress(++count / files.length);
        });
    });
    let timeout: number;
    const limit = new Promise<void>((resolve) => {
      timeout = window.setTimeout(resolve, 8000);
    });
    const minimum = new Promise<void>((resolve) =>
      window.setTimeout(resolve, reduced ? 0 : 600),
    );
    let finish: number;
    Promise.race([
      Promise.all([...assets, document.fonts.ready, minimum]),
      limit,
    ]).then(() => {
      if (stopped) return;
      stopped = true;
      setProgress(1);
      reveal(true);
      finish = window.setTimeout(() => dismiss(true), reduced ? 0 : 550);
    });
    return () => {
      stopped = true;
      clearTimeout(timeout);
      clearTimeout(finish);
    };
  }, [shop]);
  const [ready, setReady] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const hero = useRef<HTMLElement>(null);
  const selected = collection[chosen];

  useEffect(() => {
    const load = requestAnimationFrame(() => {
      try {
        const data = JSON.parse(
          localStorage.getItem("stylehub-drop-v1") || "null",
        );
        if (data) {
          setBag(data.bag);
          save(data.saved);
          setTones(
            collection.map((item, i) =>
              item.tones.includes(data.tones?.[i])
                ? data.tones[i]
                : item.tones[0],
            ),
          );
        }
      } catch {
        /* Private browsing can disable storage. */
      }
      if (
        product >= 0 &&
        collection[product].tones.includes(initialTone as Tone)
      )
        setTones((old) =>
          old.map((t, i) => (i === product ? (initialTone as Tone) : t)),
        );
      setReady(true);
    });
    const node = hero.current;
    if (!node) return () => cancelAnimationFrame(load);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const scroll = () =>
      node.style.setProperty(
        "--scroll",
        motion.matches ? "0px" : Math.min(scrollY, innerHeight) * 0.18 + "px",
      );
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      cancelAnimationFrame(load);
      window.removeEventListener("scroll", scroll);
    };
  }, [initialTone, product]);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(
          "stylehub-drop-v1",
          JSON.stringify({ bag, saved, tones }),
        );
      } catch {}
  }, [bag, saved, tones, ready]);
  useEffect(() => {
    const d = dialog.current!;
    if (panel) {
      if (!d.open) d.showModal();
      d.scrollTop = 0;
    } else d.close();
  }, [panel]);

  function openProduct(i: number, previewImage?: HTMLImageElement) {
    if (!standalone) {
      setPanel("");
      const source =
        previewImage ??
        document.querySelector<HTMLImageElement>(
          panel
            ? `dialog [data-product="${i}"] img`
            : `:is(.match,.fieldPiece)[data-product="${i}"] img`,
        );
      beginProductTransition(collection[i].id, source);
      router.push(
        productUrl(i, previewImage ? collection[i].tones[0] : tones[i]),
      );
      return;
    }
    choose(i);
    setSize(collection[i].group === "Accessories" ? "One size" : "");
    setPanel("Product");
  }
  function chooseTone(i: number, c: Tone) {
    setTones((prev) => prev.map((t, j) => (i === j ? c : t)));
    if (i === product)
      window.history.replaceState(window.history.state, "", productUrl(i, c));
  }
  function swatches(i: number) {
    return (
      <div
        className="tones"
        role="group"
        aria-label={collection[i].name + " colors"}
      >
        {collection[i].tones.map((c) => (
          <button
            type="button"
            key={c}
            title={c}
            aria-label={c}
            aria-pressed={tones[i] === c}
            onClick={() => chooseTone(i, c)}
          >
            <span style={{ background: colors[c] }} />
          </button>
        ))}
      </div>
    );
  }
  const nav = (
    <>
      {standalone ? (
        <>
          <button onClick={() => setPanel("All products")}>Shop</button>
          <button onClick={() => setPanel("Men")}>Men</button>
          <button onClick={() => setPanel("Women")}>Women</button>
        </>
      ) : (
        <>
          <Link href="/products">Shop</Link>
          <Link href="/products?gender=men">Men</Link>
          <Link href="/products?gender=women">Women</Link>
        </>
      )}
      <a href={shop ? "/#about" : "#about"}>About</a>
    </>
  );
  const list =
    panel === "Saved"
      ? saved
      : panel === "Men"
        ? edits.men
        : panel === "Women"
          ? edits.women
          : panel === "Off Duty"
            ? [3, 1]
            : collection
                .map((_, i) => i)
                .filter((i) =>
                  collection[i].name
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()),
                );
  const row = (i: number) => (
    <button
      key={i}
      className="dropRow"
      data-product={i}
      onClick={() => openProduct(i)}
    >
      <Garment index={i} tone={tones[i]} />
      <span>
        {collection[i].name}
        <br />
        {price(collection[i].price)}
      </span>
      <Plus />
    </button>
  );

  const header = (
    <header>
      <a className="logo" href={shop ? "/" : "#top"}>
        STYLEHUB
      </a>
      <nav>{nav}</nav>
      <div className="tools">
        <button
          aria-label="Search"
          onClick={() => {
            search("");
            setPanel("Search");
          }}
        >
          <Search />
        </button>
        <button aria-label="Saved" onClick={() => setPanel("Saved")}>
          <Heart fill={saved.length ? "currentColor" : "none"} />
        </button>
        <button aria-label="Bag" onClick={() => setPanel("Bag")}>
          <ShoppingBag />
          {bag.length || ""}
        </button>
        <button
          className="mobileMenu"
          aria-label="Menu"
          onClick={() => setPanel("Menu")}
        >
          <Menu />
        </button>
      </div>
    </header>
  );
  return (
    <>
      {!dismissed && <Curtain progress={progress} />}
      <main
        aria-busy={!revealed}
        className={`drop ${display.variable} ${textFace.variable}`}
        id="top"
      >
        {shop ? (
          <>
            {header}
            <Catalog
              key={product + edit + initialSearch}
              product={product}
              edit={edit}
              initialSearch={initialSearch}
              tones={tones}
              previewColor={(tone) =>
                setTones((old) =>
                  old.map((value, i) =>
                    collection[i].tones.includes(tone) ? tone : value,
                  ),
                )
              }
              selectTone={(tone) => chooseTone(product, tone)}
              swatches={swatches}
              saved={saved}
              toggle={(i) =>
                save(
                  saved.includes(i)
                    ? saved.filter((j) => j !== i)
                    : [...saved, i],
                )
              }
              add={(index, size) => {
                setBag([...bag, { index, tone: tones[index], size }]);
                setPanel("Bag");
              }}
            />
          </>
        ) : (
          <>
            {header}
            <section className="campaign" ref={hero}>
              <img
                className="heroPhoto"
                src={photo("atelier")}
                alt="Olive field jacket layered over a cream knit polo"
                fetchPriority="high"
              />
              <div className="headline">
                <small>Collection N° 01</small>
                <h1>The Field Edit</h1>
                {standalone ? (
                  <button
                    className="under"
                    onClick={() => setPanel("All products")}
                  >
                    Explore the collection <ArrowUpRight />
                  </button>
                ) : (
                  <Link className="under" href="/products">
                    Explore the collection <ArrowUpRight />
                  </Link>
                )}
              </div>
              <a className="lookLink" href="#featured">
                Discover the pieces ↓
              </a>
            </section>
            <FieldShowcase
              tones={tones}
              open={openProduct}
              swatches={swatches}
            />
            <section className="outfit" id="look" aria-label="Shop the look">
              <div className="portrait">
                <img
                  src={photo("look")}
                  alt="A washed black tee worn with sand cargo pants"
                />
                {outfit.map((i, n) => (
                  <button
                    key={i}
                    className={"pin pin" + n}
                    aria-label={"View " + collection[i].name}
                    onClick={() => openProduct(i)}
                  >
                    <span>0{n + 1}</span>
                  </button>
                ))}
              </div>
              <div className="lookTitle">
                <h2>Shop the look</h2>
                <button
                  className="under"
                  onClick={() => {
                    setSize("");
                    setPanel("Shop the look");
                  }}
                >
                  Add both <Plus />
                </button>
              </div>
              {outfit.map((i, n) => (
                <article data-product={i} className={"match match" + n} key={i}>
                  <button className="matchImage" onClick={() => openProduct(i)}>
                    <Garment index={i} tone={tones[i]} />
                  </button>
                  <div>
                    <small>
                      0{n + 1} &nbsp; / &nbsp; {tones[i]}
                    </small>
                    <h3>
                      <button onClick={() => openProduct(i)}>
                        {collection[i].name} <ArrowUpRight />
                      </button>
                    </h3>
                    <p>{price(collection[i].price)}</p>
                    {swatches(i)}
                  </div>
                </article>
              ))}
            </section>
            <Construction
              open={(index, image) => {
                chooseTone(index, collection[index].tones[0]);
                openProduct(index, image);
              }}
            />
            <section className="story" id="about">
              <div>
                <small>About StyleHub</small>
                <h2>
                  Everyday pieces,
                  <br />
                  <em>considered together.</em>
                </h2>
                <p>
                  We put together small collections around relaxed cuts and
                  earthy colours, so the same pieces work together across
                  seasons.
                </p>
              </div>
              <div>
                {help.map(([q, a], i) => (
                  <details key={q}>
                    <summary>{q}</summary>
                    <p>
                      {a}{" "}
                      {i === 2 && !standalone && (
                        <Link className="under" href="/orders">
                          My orders
                        </Link>
                      )}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          </>
        )}
        <footer>
          <a className="logo" href={shop ? "/" : "#top"}>
            STYLEHUB
          </a>
          <nav>{nav}</nav>
          <a href={shop ? "/#about" : "#about"}>Shopping help</a>
          <a href="#top">Back to top ↑</a>
        </footer>
        <dialog
          ref={dialog}
          aria-label={panel || "Shop"}
          onCancel={() => setPanel("")}
          onClick={(e) => {
            if (
              e.target === dialog.current &&
              e.clientX < dialog.current.getBoundingClientRect().left
            )
              setPanel("");
          }}
        >
          <div className="panelTitle">
            <h2>{panel === "Product" ? selected.name : panel}</h2>
            <button aria-label="Close" onClick={() => setPanel("")}>
              <X />
            </button>
          </div>
          {panel === "Menu" ? (
            <nav onClickCapture={() => setPanel("")}>{nav}</nav>
          ) : panel === "Bag" ? (
            <>
              {!bag.length && <p>Your bag is empty.</p>}
              {bag.map(({ index: i, tone, size }, j) => (
                <div key={j} className="dropRow">
                  <Garment index={i} tone={tone} />
                  <span>
                    {collection[i].name}
                    <br />
                    {tone} · {size} · {price(collection[i].price)}
                  </span>
                  <button
                    aria-label="Remove"
                    onClick={() => setBag(bag.filter((_, k) => k !== j))}
                  >
                    <X />
                  </button>
                </div>
              ))}
              <p>
                Subtotal{" "}
                {price(bag.reduce((n, l) => n + collection[l.index].price, 0))}
              </p>
              <p>Preview bag · Sample items cannot be ordered.</p>
              <button className="blackBtn" onClick={() => setPanel("")}>
                Continue browsing
              </button>
            </>
          ) : panel === "Product" || panel === "Shop the look" ? (
            <>
              {panel === "Product" ? (
                <>
                  <Garment index={chosen} tone={tones[chosen]} />
                  <p>
                    {price(selected.price)} · {tones[chosen]}
                  </p>
                  {swatches(chosen)}
                </>
              ) : (
                <>
                  {row(1)}
                  {row(4)}
                </>
              )}
              {panel === "Product" && selected.group === "Accessories" ? (
                <p>One size</p>
              ) : (
                <>
                  {" "}
                  <p>
                    {panel === "Product"
                      ? "Select size"
                      : "Select a size for both pieces"}
                  </p>
                  <div className="sizes">
                    {["S", "M", "L", "XL"].map((s) => (
                      <button
                        key={s}
                        aria-pressed={size === s}
                        onClick={() => setSize(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button
                className="blackBtn"
                disabled={!size}
                onClick={() => {
                  setBag([
                    ...bag,
                    ...(panel === "Product" ? [chosen] : [1, 4]).map(
                      (index) => ({
                        index,
                        tone: tones[index],
                        size,
                      }),
                    ),
                  ]);
                  setPanel("Bag");
                }}
              >
                Add to preview bag
              </button>
              {panel === "Product" && (
                <button
                  className="under"
                  onClick={() =>
                    save(
                      saved.includes(chosen)
                        ? saved.filter((i) => i !== chosen)
                        : [...saved, chosen],
                    )
                  }
                >
                  {saved.includes(chosen)
                    ? "Remove from saved"
                    : "Save to wishlist"}
                </button>
              )}
            </>
          ) : (
            <>
              {panel === "Search" && (
                <input
                  type="search"
                  aria-label="Find a piece"
                  placeholder="Search the collection"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              )}
              {list.map(row)}
              {!list.length && (
                <p>
                  {panel === "Saved"
                    ? "No saved pieces yet."
                    : "No matches. Try cargo or tee."}
                </p>
              )}
              {!standalone && panel === "All products" && (
                <Link className="under" href="/products">
                  Browse store catalogue <ArrowUpRight />
                </Link>
              )}
            </>
          )}
        </dialog>
      </main>
    </>
  );
}
