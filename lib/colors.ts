const COLOR_SWATCH_MAP: Record<string, string> = {
  olive: "#5F6B46",
  sage: "#8B9B82",
  forest: "#2C4C3B",
  green: "#4A7C59",
  moss: "#5A6B47",
  sand: "#C7B89E",
  ecru: "#ECE6D8",
  cream: "#F2EDE0",
  ivory: "#F5F1E6",
  white: "#F5F5F7",
  offwhite: "#ECE9E2",
  beige: "#D2C4AC",
  tan: "#C2A681",
  camel: "#B89365",
  khaki: "#A69B7C",
  taupe: "#8F8275",
  navy: "#26334D",
  indigo: "#314266",
  denim: "#4C6487",
  blue: "#4B6FA5",
  slate: "#5D6B7E",
  charcoal: "#45474C",
  grey: "#7D8087",
  gray: "#7D8087",
  silver: "#B5B9C2",
  black: "#1D1E22",
  espresso: "#4A3528",
  brown: "#6E4D36",
  chocolate: "#4B3224",
  rust: "#9E4F34",
  terracotta: "#B6644B",
  burgundy: "#6E2C3B",
  maroon: "#5B2632",
  red: "#B53A3A",
  pink: "#D69AA6",
  yellow: "#D7B85B",
  mustard: "#C1983D",
  orange: "#C9723E",
  purple: "#6A5480",
  lavender: "#A79BBF",
  teal: "#3B7A7C",
};

export function colorToSwatch(color: string | null | undefined): string {
  if (!color) return "#8e95a8";
  const key = color.trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (COLOR_SWATCH_MAP[key]) return COLOR_SWATCH_MAP[key];
  for (const [name, hex] of Object.entries(COLOR_SWATCH_MAP)) {
    if (key.includes(name)) return hex;
  }
  return "#8e95a8";
}
