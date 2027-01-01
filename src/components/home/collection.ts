export const colors = {
  Indigo: "#2f3f5c",
  Olive: "#626044",
  Black: "#232220",
  Sand: "#cdbba4",
  Stone: "#96938f",
  Red: "#c00822",
  Blue: "#093997",
  Espresso: "#422a21",
  "Blue Stripe": "repeating-linear-gradient(90deg,#8baad0 0 3px,#fff 3px 6px)",
  Ivory: "#e6ddce",
  Taupe: "#958174",
  Champagne: "#d9bea8",
  White: "#fff",
};
export type Tone = keyof typeof colors;
export const sizes = ["S", "M", "L", "XL"];
type Piece = {
  id: string;
  name: string;
  price: number;
  tones: Tone[];
  group: string;
  description: string;
  fit: string;
  pairing: string;
  tonePhotos?: boolean;
};
// Keep these IDs and their order stable for the existing preview bag.
export const collection: Piece[] = [
  {
    id: "shorts",
    name: "Utility Cargo Shorts",
    price: 1499,
    tones: ["Olive", "Black", "Sand", "Stone"],
    group: "Shorts",
    description:
      "Room through the thigh, an adjustable drawcord and deep side pockets. Cut to sit just above the knee.",
    fit: "Relaxed leg · Elastic waist",
    pairing: "tee",
  },
  {
    id: "tee",
    name: "Washed Boxy Tee",
    price: 1299,
    tones: ["Black", "Stone", "Sand"],
    group: "Tops",
    description:
      "A washed finish gives this everyday tee a worn-in feel. Dropped shoulders and a straight hem keep the shape boxy.",
    fit: "Boxy fit · Dropped shoulder",
    pairing: "pants",
  },
  {
    id: "hoodie",
    name: "Zip Hoodie",
    price: 2499,
    tones: ["Olive", "Black", "Stone"],
    group: "Layers",
    description:
      "A full zip, generous hood and divided front pocket. Wear it open over a tee or zipped up to the neck.",
    fit: "Relaxed fit · Ribbed hem",
    pairing: "shorts",
  },
  {
    id: "jacket",
    name: "Work Jacket",
    price: 2999,
    tones: ["Black", "Stone", "Sand"],
    group: "Layers",
    description:
      "A short workwear silhouette with a point collar, patch pocket and exposed zip. Layer over a longer tee.",
    fit: "Boxy fit · Hip length",
    pairing: "tee",
  },
  {
    id: "pants",
    name: "Cargo Pants",
    price: 2299,
    tones: ["Sand", "Black", "Stone"],
    group: "Pants",
    description:
      "Straight, roomy legs fall over your shoes. Low-profile cargo pockets keep the lines clean.",
    fit: "Wide leg · Mid rise",
    pairing: "crew",
  },
  {
    id: "shell",
    name: "Field Windbreaker",
    price: 3299,
    tones: ["Olive", "Black", "Sand"],
    group: "Layers",
    description:
      "A high stand collar frames the face. Cinch the hem for a cropped shape or leave it loose over a hoodie.",
    fit: "Oversized fit · Adjustable hem",
    pairing: "cap",
  },
  {
    id: "polo",
    name: "Open Knit Polo",
    price: 1799,
    tones: ["Sand", "Stone", "Black"],
    group: "Tops",
    description:
      "An open collar and a fine textured knit give this easy short-sleeved polo a soft drape.",
    fit: "Relaxed fit · Open collar",
    pairing: "shorts",
  },
  {
    id: "crew",
    name: "Studio Crewneck",
    price: 1999,
    tones: ["Black", "Sand", "Stone"],
    group: "Layers",
    description:
      "A clean round neck with volume through the sleeves. Ribbed cuffs and hem draw the silhouette back in.",
    fit: "Oversized fit · Ribbed cuffs",
    pairing: "pants",
  },
  {
    id: "cap",
    name: "Six Panel Cap",
    price: 899,
    tones: ["Black", "Sand", "Stone"],
    group: "Accessories",
    description:
      "A low crown and curved peak with tonal topstitching. Adjust the back strap to find your fit.",
    fit: "Adjustable · One size",
    pairing: "shell",
  },
  {
    id: "classic",
    name: "Classic Tee",
    price: 1199,
    tones: ["Red", "White", "Blue"],
    group: "Tops",
    description:
      "A clean crew neck, generous sleeves and a straight hem. Wear it loose over cargos or tucked into a pair of high-rise trousers.",
    fit: "Relaxed fit · Dropped shoulder",
    pairing: "shorts",
  },

  {
    id: "dress",
    name: "Draped Midi Dress",
    price: 3899,
    tones: ["Espresso", "Black", "Stone"],
    group: "Dresses",
    description:
      "A softly draped neckline and a fitted waist open into a full skirt that falls below the knee.",
    fit: "Fitted bodice · Flared skirt",
    pairing: "jacket",
  },
  {
    id: "shirt",
    name: "Linen Shirt",
    price: 2199,
    tones: ["Blue Stripe", "Ivory", "Stone", "Black"],
    group: "Shirts",
    description:
      "A casual linen shirt with a pointed collar. Long sleeves and a gently curved hem give it a clean line. Wear it tucked in or open over a tee.",
    fit: "Relaxed fit · Curved hem",
    pairing: "trousers",
  },
  {
    id: "trousers",
    name: "Pleated Trousers",
    price: 2799,
    tones: ["Taupe", "Black", "Stone"],
    group: "Pants",
    description:
      "Fine front pleats give room through the hip. A pressed crease follows the straight leg to a full-length hem.",
    fit: "Mid rise · Full-length straight leg",
    pairing: "shirt",
  },
  {
    id: "skirt",
    name: "Bias Midi Skirt",
    price: 2499,
    tones: ["Champagne", "Stone", "Black"],
    group: "Skirts",
    description:
      "Cut on the bias for a fluid drape, this skirt skims the hips and flares gently at the hem.",
    fit: "High waist · Midi length",
    pairing: "shirt",
  },
  {
    id: "blazer",
    name: "Unstructured Linen Blazer",
    price: 4499,
    tones: ["Sand", "Ivory", "Black"],
    group: "Layers",
    fit: "Soft shoulder · Hip length",
    pairing: "trousers",
    description:
      "A soft shoulder lets the linen fall straight to the hip. Notched lapels frame the two-button front, with a patch pocket on either side.",
    tonePhotos: true,
  },
  {
    id: "camp",
    name: "Camp Collar Shirt",
    price: 1999,
    tones: ["Ivory", "Olive", "Espresso"],
    group: "Shirts",
    fit: "Boxy fit · Open collar",
    pairing: "bermuda",
    description:
      "An open collar lies flat against the linen. Short sleeves and a straight hem give the shirt a boxy cut.",
    tonePhotos: true,
  },
  {
    id: "jean",
    name: "Straight Leg Jean",
    price: 2999,
    tones: ["Indigo", "Black", "Ivory"],
    group: "Pants",
    fit: "Mid rise · Straight leg",
    pairing: "classic",
    description:
      "Mid-rise denim sits just below the waist. The leg runs straight from the thigh to a full-length hem.",
    tonePhotos: true,
  },
  {
    id: "bermuda",
    name: "Tailored Bermuda Short",
    price: 1899,
    tones: ["Taupe", "Sand", "Black"],
    group: "Shorts",
    fit: "Pleated front · Knee length",
    pairing: "camp",
    description:
      "A front pleat on each side gives the twill room through the thigh. The legs fall straight to the knee.",
    tonePhotos: true,
  },
  {
    id: "shirtdress",
    name: "Poplin Shirt Dress",
    price: 3499,
    tones: ["Ivory", "Blue Stripe", "Black"],
    group: "Dresses",
    fit: "Belted waist · Midi length",
    pairing: "tote",
    description:
      "A pointed collar and a row of buttons run down the front of this poplin dress. Tie the matching belt at the waist or wear the skirt loose.",
    tonePhotos: true,
  },
  {
    id: "cardigan",
    name: "Cotton Cable Cardigan",
    price: 2799,
    tones: ["Ivory", "Stone", "Espresso"],
    group: "Layers",
    fit: "Relaxed fit · Ribbed cuffs",
    pairing: "skirt",
    description:
      "Cotton cables run down the body and sleeves. Ribbed cuffs gather the loose sleeves at the wrist.",
    tonePhotos: true,
  },
  {
    id: "widetrouser",
    name: "Wide Linen Trouser",
    price: 2699,
    tones: ["Ivory", "Sand", "Black"],
    group: "Pants",
    fit: "High waist · Wide leg",
    pairing: "cardigan",
    description:
      "A high waistband sits flat against the body. Wide linen legs fall in long folds to the hem.",
    tonePhotos: true,
  },
  {
    id: "tote",
    name: "Canvas Market Tote",
    price: 1299,
    tones: ["Sand", "Olive", "Black"],
    group: "Accessories",
    fit: "One size · Reinforced handles",
    pairing: "shirtdress",
    description:
      "A wide base gives the cotton canvas bag its shape. Reinforced handles extend down the sides and sit over the shoulder.",
    tonePhotos: true,
  },
];
export const price = (amount: number) => "₹" + amount.toLocaleString("en-IN");
export const photo = (name: string) => "/drop/" + name + ".webp";
export const slugFor = (item: Piece) => "drop-" + item.id;
export const productUrl = (index: number, tone: Tone) =>
  "/products/" +
  slugFor(collection[index]) +
  "?color=" +
  encodeURIComponent(tone);
export const edits: Record<string, number[]> = {
  men: [11, 12, 9, 5, 1, 0, 7, 3, 8, 14, 15, 16, 17, 21],
  women: [10, 13, 11, 12, 9, 6, 4, 1, 2, 8, 3, 14, 18, 19, 20, 16, 21],
  off: [3, 7, 8, 1],
};
