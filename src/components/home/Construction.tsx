"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { collection, photo } from "./collection";
import "./construction.css";
import { useTurntable, stopFor } from "./useTurntable";

const pieces = [
  {
    index: 0,
    label: "Shorts",
    prefix: "",
    frames: 9,
    details: [
      [
        "Thread",
        "Tonal stitching",
        "Two lines of olive thread trace the edge of each pocket flap.",
      ],
      [
        "Button",
        "Brass-tone snap",
        "A single press stud sits beneath the flap, keeping the fastening out of sight.",
      ],
      [
        "Finish",
        "Washed twill",
        "A soft, matte surface with a lighter wash along the seams.",
      ],
    ],
  },
  {
    index: 11,
    label: "Shirt",
    prefix: "shirt-",
    frames: 8,
    details: [
      [
        "Fabric",
        "Striped linen",
        "Blue and white stripes reveal the fine variations in the linen yarn.",
      ],
      [
        "Stitching",
        "Collar stitching",
        "A fine line of white thread follows the point of the collar.",
      ],
      [
        "Button",
        "Pearl finish",
        "White thread crosses the four holes of a pearlescent button.",
      ],
      [
        "Finish",
        "Curved hem",
        "A narrow folded edge follows the curve of the shirt, ready to wear untucked.",
      ],
    ],
  },
  {
    index: 12,
    label: "Trousers",
    prefix: "trousers-",
    frames: 8,
    details: [
      [
        "Fabric",
        "Taupe twill",
        "A fine diagonal weave gives the cloth its subtle texture.",
      ],
      [
        "Stitching",
        "Belt loops",
        "Closely spaced stitches anchor each loop to the waistband.",
      ],
      [
        "Button",
        "Dark brown button",
        "A deep brown four-hole button sets off the lighter taupe waistband.",
      ],
      [
        "Finish",
        "Pressed crease",
        "A sharp crease runs from the front pleat to the full-length hem.",
      ],
    ],
  },
];
type Props = { open: (index: number, image: HTMLImageElement) => void };

export default function Construction({ open }: Props) {
  return (
    <>
      {pieces.map((piece, n) => (
        <Chapter key={piece.index} chapter={n} open={open} />
      ))}
    </>
  );
}
function Chapter({ chapter, open }: Props & { chapter: number }) {
  const { index, label, prefix, frames, details } = pieces[chapter];
  const item = collection[index];
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const manual = useTurntable(root, prefix, details.length, setStep);
  function go(i: number) {
    const el = root.current!;
    const distance = el.offsetHeight - el.firstElementChild!.clientHeight;
    if (distance <= 1) {
      setStep(i);
      manual.current(i);
      return;
    }
    manual.current(-1);
    window.scrollTo({
      top:
        window.scrollY +
        el.getBoundingClientRect().top +
        distance * stopFor(i, details.length),
      behavior: "smooth",
    });
  }
  return (
    <section
      className="construction"
      ref={root}
      id={"craft-" + item.id}
      aria-label={item.name + " design preview"}
    >
      <div className="craftStage">
        <nav className="craftNav" aria-label="Explore construction">
          {pieces.map((p, i) => (
            <a
              key={p.index}
              href={"#craft-" + collection[p.index].id}
              aria-current={i === chapter ? "location" : undefined}
            >
              {p.label}
            </a>
          ))}
        </nav>
        <div className="craftIntro">
          <small>Design preview · 0{chapter + 1}</small>
          <h2>{item.name}</h2>
          <button
            className="under"
            onClick={() =>
              open(
                index,
                root.current!.querySelector<HTMLImageElement>(
                  ".turntable > img.active",
                )!,
              )
            }
          >
            View {label.toLowerCase()} <ArrowUpRight />
          </button>
        </div>
        <div
          className="turntable"
          role="slider"
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={0}
          aria-label={"Rotate " + item.name}
        >
          <canvas aria-hidden="true" />
          {Array.from({ length: frames }, (_, i) => (
            <img
              key={i}
              alt=""
              loading="lazy"
              src={photo(prefix + "turn-" + i)}
              draggable={false}
              className={0 === i ? "active" : ""}
            />
          ))}
          <span aria-hidden="true" className="callout">
            <i className="craftPin" />
            <i className="leader" key={step} />
          </span>
          <span aria-hidden="true" className="craftLoupe">
            {details.map(([label], i) => (
              <img
                key={label}
                alt=""
                loading="lazy"
                src={photo(prefix + "detail-" + i)}
                draggable={false}
                className={step === i ? "on" : ""}
              />
            ))}
          </span>
          <span className="rotateHint">↔ Drag to rotate</span>
        </div>
        <div className="craftNotes">
          <div className="craftTabs">
            {details.map(([label], i) => (
              <button
                key={label}
                aria-pressed={step === i}
                onClick={() => go(i)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="craftCopy" key={step}>
            <h3>{details[step][1]}</h3>
            <p>{details[step][2]}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
