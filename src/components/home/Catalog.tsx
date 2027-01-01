"use client";

import Link from "next/link";
import {
  useState,
  useRef,
  useEffect,
  type MouseEvent,
  type ReactNode,
} from "react";
import { ArrowUpRight, Heart, Search, X } from "lucide-react";
import {
  collection,
  colors,
  edits,
  productUrl,
  sizes,
  price,
  type Tone,
} from "./collection";
import {
  beginProductTransition,
  finishProductTransition,
} from "./product-transition";
import ColorCarousel from "./ColorCarousel";
import { ProductRotation } from "./Construction";
import Garment from "./Garment";
import "./catalog.css";

type Props = {
  product: number;
  edit: string;
  initialSearch: string;
  tones: Tone[];
  selectTone: (tone: Tone) => void;
  previewColor: (tone: Tone) => void;
  swatches: (i: number) => ReactNode;
  saved: number[];
  toggle: (i: number) => void;
  add: (i: number, size: string) => void;
};
const groups = [
  "All",
  "Dresses",
  "Shirts",
  "Pants",
  "Skirts",
  "Tops",
  "Shorts",
  "Layers",
  "Accessories",
];
const all = [
  10, 11, 12, 5, 13, 6, 9, 4, 3, 1, 0, 2, 8, 7, 14, 15, 16, 17, 18, 19, 20, 21,
];

export default function Catalog({
  product,
  edit,
  initialSearch,
  tones,
  swatches,
  previewColor,
  selectTone,
  saved,
  toggle,
  add,
}: Props) {
  const [group, filter] = useState("All");
  const [sort, order] = useState("");
  const [color, tint] = useState("");
  const [term, search] = useState(initialSearch);
  const [size, pick] = useState("");

  const [playing, setPlaying] = useState(true);
  const [guide, showGuide] = useState(false);
  const [range, limit] = useState(0);
  const item = collection[product];
  const gallery = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = gallery.current;
    if (!element || !item) return;
    const frame = requestAnimationFrame(() => {
      const target = element.querySelector<HTMLImageElement>(
        '[data-slot="centre"] img',
      );
      if (target) finishProductTransition(item.id, target);
    });
    return () => cancelAnimationFrame(frame);
  }, [item]);
  function start(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (
      event.button ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      event.defaultPrevented
    )
      return;
    beginProductTransition(
      id,
      event.currentTarget.closest("article")?.querySelector("img"),
    );
  }
  function heart(i: number) {
    const active = saved.includes(i);
    return (
      <button
        className="wish"
        aria-label={"Save " + collection[i].name}
        aria-pressed={active}
        onClick={() => toggle(i)}
      >
        <Heart fill={active ? "currentColor" : "none"} />
      </button>
    );
  }
  function grid(indices: number[]) {
    return (
      <div className="pieces">
        {indices.map((i) => {
          const piece = collection[i],
            href = productUrl(i, tones[i]);
          return (
            <article key={piece.id}>
              {heart(i)}
              <Link
                onClick={(e) => start(e, piece.id)}
                href={href}
                className="cutout"
              >
                <Garment index={i} tone={tones[i]} />
              </Link>
              <div className="caption">
                <Link onClick={(e) => start(e, piece.id)} href={href}>
                  {piece.name}
                </Link>
                <span>{price(piece.price)}</span>
              </div>
              {swatches(i)}
            </article>
          );
        })}
      </div>
    );
  }
  if (!item) {
    const selection = Object.hasOwn(edits, edit) ? edits[edit] : all;
    const shown = selection.filter((i) => {
      const p = collection[i];
      return (
        (group === "All" || group === p.group) &&
        (!range || p.price <= range) &&
        (!color || p.tones.includes(color as Tone)) &&
        (p.name + " " + p.group)
          .toLowerCase()
          .includes(term.trim().toLowerCase())
      );
    });
    if (sort)
      shown.sort(
        (a, b) =>
          (collection[a].price - collection[b].price) *
          (sort === "low" ? 1 : -1),
      );
    const reset = () => {
      filter("All");
      tint("");
      limit(0);
      search("");
    };
    return (
      <section className="catalogue">
        <div className="collectionIntro">
          <small>Collection N° 01</small>
          <h1>
            {selection === all
              ? "The Field Edit"
              : edit === "off"
                ? "Off Duty"
                : edit === "men"
                  ? "Men"
                  : "Women"}
          </h1>
          <span>
            {shown.length} {shown.length === 1 ? "piece" : "pieces"}
          </span>
        </div>
        <div className="browseBar">
          <div>
            {groups
              .filter(
                (g) =>
                  g === "All" ||
                  selection.some((i) => collection[i].group === g),
              )
              .map((g) => (
                <button
                  key={g}
                  aria-pressed={group === g}
                  onClick={() => filter(g)}
                >
                  {g}
                </button>
              ))}
          </div>
          <div>
            <label>
              <Search />
              <input
                value={term}
                type="search"
                placeholder="Search"
                aria-label="Search collection"
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label="Colour"
              value={color}
              onChange={(e) => {
                tint(e.target.value);
                if (e.target.value) previewColor(e.target.value as Tone);
              }}
            >
              <option value="">Colour</option>
              {Object.keys(colors).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              aria-label="Price"
              value={range}
              onChange={(e) => limit(Number(e.target.value))}
            >
              <option value={0}>Price</option>
              {[1500, 2000, 2500, 3000, 4000].map((n) => (
                <option key={n} value={n}>
                  Up to {price(n)}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              <option value="">Featured</option>
              <option value="low">Price ↑</option>
              <option value="high">Price ↓</option>
            </select>
          </div>
        </div>
        {(term.trim() || color || range > 0 || group !== "All") && (
          <div className="resetLine">
            <button onClick={reset}>
              Clear filters <X />
            </button>
            {selection !== all && (
              <Link href="/products">
                Shop all <ArrowUpRight />
              </Link>
            )}
          </div>
        )}
        {shown.length ? (
          grid(shown)
        ) : (
          <p className="empty">No pieces match those filters.</p>
        )}
      </section>
    );
  }
  const pants = ["Pants", "Shorts", "Skirts"].includes(item.group),
    oneSize = item.group === "Accessories";
  const related = all
    .filter((i) => i !== product)
    .sort(
      (a, b) =>
        Number(collection[b].id === item.pairing) -
        Number(collection[a].id === item.pairing),
    )
    .slice(0, 3);
  return (
    <div className="catalogue">
      <div className="crumb">
        <Link href="/products">Collection</Link> &nbsp; / &nbsp; {item.name}
      </div>
      <section className="detailSheet" ref={gallery}>
        <ColorCarousel
          product={product}
          tone={tones[product]}
          select={selectTone}
          playing={playing}
          setPlaying={setPlaying}
        />
        <div
          className="specs"
          onClickCapture={() => setPlaying(false)}
          onFocusCapture={() => setPlaying(false)}
        >
          <small>
            {item.tonePhotos ? "Considered Everyday" : "The Field Edit"} &nbsp;
            / &nbsp; {item.group}
          </small>
          <h1>{item.name}</h1>
          <p className="piecePrice">{price(item.price)}</p>
          <p>{item.description}</p>
          <strong aria-live={playing ? "off" : "polite"}>
            Colour <span>{tones[product]}</span>
          </strong>
          {swatches(product)}
          {!oneSize && (
            <>
              <div className="caption">
                <strong>
                  Size <span>{size}</span>
                </strong>
                <button
                  className="under"
                  aria-expanded={guide}
                  onClick={() => showGuide(!guide)}
                >
                  Size guide
                </button>
              </div>
              {guide && (
                <p className="guide">
                  {item.group === "Dresses"
                    ? "Measure your bust and waist. Compare both with the dress before selecting a size. "
                    : "Measure around your "}
                  {item.group === "Dresses"
                    ? ""
                    : pants
                      ? "natural waist. "
                      : "chest at its widest point. "}
                  Approximate body measurements in cm.
                  <br />
                  {item.group === "Dresses"
                    ? "Bust / waist · S 84 / 66 · M 89 / 71 · L 94 / 76 · XL 99 / 81"
                    : pants
                      ? "S 71–76 · M 77–82 · L 83–88 · XL 89–94"
                      : "S 86–91 · M 92–97 · L 98–103 · XL 104–109"}
                </p>
              )}
              <div className="sizes">
                {sizes.map((s) => (
                  <button
                    key={s}
                    aria-pressed={s === size}
                    onClick={() => pick(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="buy">
            <button
              className="blackBtn"
              disabled={!size && !oneSize}
              onClick={() => add(product, oneSize ? "One size" : size)}
            >
              {size || oneSize ? "Add to preview bag" : "Select a size"}
              <ArrowUpRight />
            </button>
            {heart(product)}
          </div>
          <details>
            <summary>Fit & styling</summary>
            <p>
              {item.fit}. Pair with the {collection[related[0]].name}.
            </p>
          </details>
          <details>
            <summary>Delivery & returns</summary>
            <p>
              This preview collection is for trying colours and sizes. Checkout,
              shipping and returns are unavailable for these samples.
            </p>
          </details>
        </div>
      </section>
      <ProductRotation product={product} key={product} />
      <div className="pair">
        <h2>
          Wear <em>it with</em>
        </h2>
        <Link className="under" href="/products">
          View all <ArrowUpRight />
        </Link>
      </div>
      {grid(related)}
    </div>
  );
}
