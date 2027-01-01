/* eslint-disable @next/next/no-img-element */
import { collection, photo, type Tone } from "./collection";
export default function Garment({
  index,
  tone,
}: {
  index: number;
  tone: Tone;
}) {
  const item = collection[index];
  const variant =
    item.tonePhotos && tone !== item.tones[0]
      ? item.id + "-" + tone.toLowerCase().replaceAll(" ", "-")
      : null;
  const striped = item.id === "shirt" && tone === "Blue Stripe";
  const base = item.id === "shirt" && !striped ? "Ivory" : item.tones[0];
  return (
    <img
      className="garment"
      data-piece={item.id}
      data-base={base}
      data-tone={
        item.tonePhotos || item.id === "classic"
          ? "Original"
          : tone === base
            ? "Original"
            : tone
      }
      src={photo(
        variant ??
          (striped
            ? "stripe"
            : item.id === "classic" && tone !== "Red"
              ? tone.toLowerCase()
              : item.id),
      )}
      alt={tone + " " + item.name}
      draggable={false}
    />
  );
}
