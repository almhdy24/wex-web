// Tracks open dialogs/sheets so only the topmost one handles Esc and Tab (a sheet opened from inside a modal).
const stack = [];

export function pushLayer(token) {
  stack.push(token);
}

export function popLayer(token) {
  const i = stack.indexOf(token);
  if (i >= 0) stack.splice(i, 1);
}

export const isTopLayer = (token) => stack[stack.length - 1] === token;
