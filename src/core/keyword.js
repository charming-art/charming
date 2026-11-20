// Validates an option that takes one of a few keywords, such as an anchor, like Plot's: compared
// ignoring case, it's returned in lowercase, else it throws, naming the option and its value.
export function keyword(input, name, allowed) {
  const i = `${input}`.toLowerCase();
  if (!allowed.includes(i)) throw new Error(`invalid ${name}: ${input}`);
  return i;
}

// Like keyword, for an option that may be omitted: undefined or null is returned as it is.
export function maybeKeyword(input, name, allowed) {
  return input == null ? input : keyword(input, name, allowed);
}
