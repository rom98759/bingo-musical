type Child = Node | string | number | null | false | undefined;
type Props = Record<string, unknown>;

/** Text always goes through text nodes: titles come from files made by strangers. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;
    if (key.startsWith("on") && typeof value === "function") el.addEventListener(key.slice(2), value as EventListener);
    else if (key === "class") el.className = String(value);
    else if (key in el && !key.startsWith("aria")) (el as unknown as Props)[key] = value;
    else el.setAttribute(key, String(value));
  }
  append(el, children);
  return el;
}

export function append(el: Element, children: Child[]): void {
  el.append(...children.filter(c => c !== null && c !== undefined && c !== false).map(c => (typeof c === "number" ? String(c) : c as Node | string)));
}

export function fill(el: Element, ...children: Child[]): void {
  el.replaceChildren();
  append(el, children);
}

/** `content` must come from the code, never from a file. */
export function svg(content: string, box: string, attributes: Record<string, string> = {}): SVGSVGElement {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  el.setAttribute("viewBox", box);
  el.setAttribute("aria-hidden", "true");
  for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, v);
  el.innerHTML = content;
  return el;
}

const ICONS = {
  next: '<path d="M5 4l10 8-10 8V4zM19 5v14"/>',
  replay: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
  play: '<path d="M7 4l13 8-13 8V4z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18"/>',
  undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
  shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  cup: '<path d="M8 4h8v6a4 4 0 0 1-8 0V4zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 20h8"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  open: '<path d="M3 19V5h6l2 3h10v11z"/>',
  save: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  warn: '<path d="M12 4l9 16H3zM12 10v4M12 17v.5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 16.5v.5"/>',
} as const;
export type IconName = keyof typeof ICONS;

export const icon = (name: IconName, size = 16): SVGSVGElement => svg(ICONS[name], "0 0 24 24", {
  width: String(size), height: String(size), fill: "none", stroke: "currentColor",
  "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round",
});

/** Asks first. `danger` is for what cannot be undone. */
export function confirmBox(title: string, text: string, action: string, danger = true): Promise<boolean> {
  return new Promise(resolve => {
    const box = h("dialog", { class: "box", onclose: () => { box.remove(); resolve(box.returnValue === "yes"); } },
      h("form", { method: "dialog" },
        h("h2", {}, title), h("p", {}, text),
        h("div", { class: "row end" }, h("button", { value: "no" }, "Annuler"), h("button", { class: danger ? "danger" : "pri", value: "yes" }, action))));
    document.body.append(box);
    box.showModal();
  });
}

export function pickFiles(options: { accept?: string; folder?: boolean }): Promise<File[]> {
  return new Promise(resolve => {
    const input = h("input", { type: "file", accept: options.accept, multiple: options.folder === true });
    if (options.folder) input.setAttribute("webkitdirectory", "");
    input.addEventListener("change", () => resolve([...input.files ?? []]));
    input.addEventListener("cancel", () => resolve([]));
    input.click();
  });
}

export function download(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
