/** All business details and copy, carried over from the original site. */
export const site = {
  name: "Triton Exterior Cleaning",
  url: "https://tritonexteriorcleaning.co.uk",
  location: "Shrewsbury, Shropshire",
  phone: "07585 172895",
  phoneHref: "tel:+447585172895",
  smsHref: "sms:+447585172895",
  email: "contact@tritonexteriorcleaning.co.uk",
  handle: "@tritonexteriorcleaning",
  socials: [
    { name: "Facebook", href: "https://www.facebook.com/share/16wbnVQKVa/" },
    { name: "TikTok", href: "https://www.tiktok.com/@tritonexteriorcleaning" },
    { name: "Instagram", href: "https://www.instagram.com/tritonexteriorcleaning" },
  ],
} as const;

export const nav = [
  { label: "Services", href: "/services/" },
  { label: "About", href: "/about/" },
  { label: "Contact", href: "/contact/" },
] as const;

export type ServiceId =
  | "pressure-washing" | "gutter-clearance" | "soft-washing"
  | "fascia-soffit-gutter" | "patio-repointing" | "windows-conservatories";

export type Service = {
  id: ServiceId; title: string; text: string;
  /** Short name for buttons and the 3D house. */
  short: string;
  photo: "herringbone-path" | "clear-gutter" | "patio-washing" | "fascia-brush" | "patio-repointing" | "conservatory-roof";
  alt: string;
};

export const services: Service[] = [
  { id: "pressure-washing", title: "Pressure Washing", short: "Driveway",
    text: "Professional-grade pressure washing to remove years of dirt, moss, weeds, and algae. Restore and enhance your driveway and patio areas.",
    photo: "herringbone-path", alt: "Freshly washed red herringbone block paving, still wet" },
  { id: "gutter-clearance", title: "Gutter Clearance", short: "Gutters",
    text: "Our gutter clearance service removes debris that builds up in your gutters, helping to ensure they work as intended and avoid expensive repairs due to blocked gutters.",
    photo: "clear-gutter", alt: "View along a black gutter that has been cleared of debris" },
  { id: "soft-washing", title: "Soft Washing", short: "Render",
    text: "Some sensitive ground and vertical surfaces (e.g., decking, rendering, cladding etc.) require cleaning with low-pressure methods to avoid any damage. Our soft washing services deliver gentle but effective cleaning.",
    photo: "patio-washing", alt: "Cleaning a grey stone patio with a spray lance" },
  { id: "fascia-soffit-gutter", title: "Fascia, Soffit, and Gutter Cleaning", short: "Fascias & soffits",
    text: "We can bring back the shine to your gutters, soffits, and fascias, removing that surface dirt, grime, and cobwebs that build up over time.",
    photo: "fascia-brush", alt: "A long-reach brush cleaning a white fascia board" },
  { id: "patio-repointing", title: "Patio Repointing", short: "Patio",
    text: "Over time the pointing between patio slabs can crumble away, risking weeds and moss taking hold, creating loose slabs which are unsafe to walk on. Our repointing service helps to keep your paving areas secure and pristine.",
    photo: "patio-repointing", alt: "Natural stone patio slabs with fresh, even pointing" },
  { id: "windows-conservatories", title: "Windows & Conservatories", short: "Windows",
    text: "Regular window cleaning services (including conservatories) are available to help keep your property looking at its best all year round.",
    photo: "conservatory-roof", alt: "A clean conservatory roof beside a red brick house" },
];

export const copy = {
  home: {
    title: "Professional Pressure Washing & Exterior Care",
    intro: "At Triton Exterior Cleaning, we specialise in the cleaning and restoration of your home or business’ outdoor space. Whether it’s dirty driveways, gloomy gutters, or weathered windows – we use professional cleaning methods tailored to your property to achieve the very best results. Based in Shrewsbury and serving the surrounding Shropshire area, we’re committed to reliable service, great results, and treating your home with the care it deserves.",
    whoLabel: "Who Are We?",
    whoTitle: "Exterior Cleaning Specialists",
    who: "We provide professional exterior cleaning services for homes and small businesses across Shropshire. From driveways and patios to gutters, soffits, and windows, we’re trained, insured, and equipped to get the job done properly – with care, attention to detail, and results that speak for themselves.",
    helpTitle: "How can we help you?",
    help: [
      { title: "Pressure Washing", photo: "patio-washing", alt: "Pressure washing a grey stone patio", href: "/services/#pressure-washing",
        text: "Restore the look of your driveways, patios, and paths. We use professional equipment to safely remove built-up dirt, moss, weeds, and algae, helping to bring new life back to these surfaces." },
      { title: "Gutters, Fascia & Soffit Cleaning", photo: "soffit", alt: "Clean soffits and guttering against a blue sky", href: "/services/#fascia-soffit-gutter",
        text: "Hard to reach areas are no less prone to becoming dirty over time. We can help maintain the look of your gutters, soffits, and fascias and even offer a gutter clearance service to help ensure their proper functioning." },
      { title: "Window and Conservatory Cleaning", photo: "conservatory-roof", alt: "A clean conservatory roof beside a red brick house", href: "/services/#windows-conservatories",
        text: "Brighten your home with streak-free, sparkling windows. We clean windows and conservatories with care, enhancing the view inside and out." },
    ],
    ctaTitle: "We’re here to help – Get in touch today!",
  },
  about: {
    title: "About Us",
    intro: "Based in Shrewsbury, we provide pressure washing and other exterior cleaning services to homes and small businesses throughout the Shropshire area.",
    resultsTitle: "Great results at affordable prices",
    results: [
      "Care and quality are at the heart of everything we do. From first contact, to sign-off you’ll receive a friendly and professional service. We strive to deliver exceptional results and will take great care whilst visiting your property.",
      "You’ll receive a free quotation and a clear breakdown of the costs. So you’ll know exactly what you’re getting.",
    ],
    missionTitle: "Our Mission",
    mission: "We strive to help homeowners and businesses in the Shropshire area maintain and enhance the appearance of their properties. We understand that not everyone has the time, tools, or experience to keep outdoor spaces looking their best, that’s where we come in. Whether it’s restoring driveways and patios or keeping windows, gutters, and fascias clean, we take real pride in delivering a high standard of care, every time.",
    valuesTitle: "Core Values",
    values: [
      { title: "Pride in Our Work", text: "We treat every job (big or small) with the same level of care and attention to detail. We believe that high standards and a tidy finish speak for themselves and help to build trust with our customers." },
      { title: "Reliability & Respect", text: "We show up when we say we will, respect your property at all times, and communicate clearly and professionally. We know it’s important to feel confident in the people you invite to work in your home or business." },
      { title: "Growth Through Dedication", text: "We’re committed to learning, improving, and expanding the services we offer. Every job is a chance to refine our craft and better serve the needs of the local community." },
    ],
    whyTitle: "Why Choose Us?",
    why: "We show you our appreciation by going above and beyond, ensuring a flawless experience.",
    reasons: [
      "Trained and qualified staff, including for safe use of chemicals and biocides",
      "Clear and considerate pricing",
      "Specialised public liability insurance for commercial and residential cleaning",
      "Properly equipped for every job",
    ],
  },
  services: {
    title: "Services We Offer",
    intro: "We offer a wide range of services to maintain and enhance your outdoor areas.",
    helpTitle: "How we can help",
    ctaTitle: "Contact us today!",
  },
  contact: {
    title: "Contact Us",
    intro: "To schedule a quote or to ask any questions about our services please reach out using one of the contact methods below.",
    formTitle: "Get in touch today",
    response: "We aim to respond to all enquiries within 24 hours.",
  },
} as const;

/** Link to the contact page with services already ticked. */
export const quoteHref = (ids: Iterable<ServiceId>) => {
  const list = [...ids].join(",");
  return list ? `/contact/?services=${list}#quote` : "/contact/";
};

const facebook = "https://www.facebook.com/profile.php?id=61575098504636";

/** Copied word for word from the Facebook page on 23 December 2026. Update the count when new reviews arrive. */
export const reviews = {
  score: "100% recommend",
  count: "7 reviews on Facebook",
  href: `${facebook}&sk=reviews`,
  items: [
    { name: "Lynsey N.", date: "September 2026", text: "Matt arrived yesterday and spent double the time he had quoted me for deep cleaning my exterior windows removing years of stains and reviving the PVC back to white. His attention to detail is second to none and I would not hesitate in recommending him to anyone thinking of having their windows professionally cleaned. Amazing job *****" },
    { name: "Amy C.", date: "August 2025", text: "Matt did a fantastic job cleaning the gutters on both my house and garage. He was brilliant from start to finish – efficient, professional, great attention to detail and clearly takes pride in his work. Would definitely reccomend." },
    { name: "Catherine P.", date: "August 2025", text: "matt was fantastic and worked really hard making my 30year old patio look new would highly recommend him." },
    { name: "David F.", date: "June 2025", text: "Excellent service from Matt. A fabulous job which has transformed our garden!" },
    { name: "Emma C.", date: "August 2026", text: "Very professional. Brilliant job. Would highly recommend." },
    { name: "Chris C.", date: "May 2025", text: "Brilliant work! Puts in the time and effort outstandingly and would reccomend to anyone" },
  ],
} as const;

/** Real before and after photos of the same job, from Triton's own Facebook posts. Never use generated images here. */
export const comparisons = [
  { id: "patio", title: "Patio", alt: "a sandstone patio beside a brick house" },
  { id: "gutter", title: "Inside the gutter", alt: "the inside of a gutter" },
  { id: "pvc", title: "Outside the gutter", alt: "white guttering and fascia along a garage" },
  { id: "cladding", title: "Cladding", alt: "white cladding below a roof" },
] as const;
export type ComparisonId = (typeof comparisons)[number]["id"];

/** Silent clips cut from Triton's Facebook reels (public/video). */
export const clips = [
  { id: "path", title: "Path clean, Shrewsbury", href: "https://www.facebook.com/reel/898218732936639" },
  { id: "patio", title: "Patio clean, Shrewsbury", href: "https://www.facebook.com/reel/2118207032075365" },
  { id: "windows", title: "Window clean", href: "https://www.facebook.com/reel/2312273532853994" },
  { id: "decking", title: "Decking clean", href: "https://www.facebook.com/reel/1477845150039752" },
  { id: "fascia", title: "Fascia and soffit clean, Radbrook", href: "https://www.facebook.com/reel/1479539763675371" },
] as const;
export const videosHref = `${facebook}&sk=reels_tab`;
