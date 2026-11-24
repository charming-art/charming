import figlet from "figlet";
import standard from "figlet/importable-fonts/Standard.js";
import ghost from "figlet/importable-fonts/Ghost.js";

const fonts = {standard, ghost};
const parsed = new Set();

// The figlet font of a font family, such as "figlet" or "figlet ghost", in which text is drawn as
// an ASCII-art banner, "standard" by default; or null for another family, drawn as it is.
export function figletOf(fontFamily) {
  const match = /^\s*figlet(?:\s+([\w-]+))?\s*$/i.exec(fontFamily ?? "");
  if (!match) return null;
  const name = (match[1] ?? "standard").toLowerCase();
  if (!(name in fonts)) {
    throw new Error(
      `Unknown figlet font: ${match[1]}; use "figlet" or "figlet ${Object.keys(fonts).join('" or "figlet ')}".`,
    );
  }
  return fontOf(name);
}

// Returns the name of a figlet font, parsing a built-in font the first time it is used.
function fontOf(name) {
  if (!parsed.has(name)) {
    figlet.parseFont(name, fonts[name]);
    parsed.add(name);
  }
  return name;
}
