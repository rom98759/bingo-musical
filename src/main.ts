import "./style.css";
import "./print.css";
import { isCardLink, readCardLink } from "./app/phone.ts";
import { startHost } from "./host.ts";
import { playerView } from "./ui/player.ts";

const root = document.querySelector<HTMLElement>("#app")!;

// One page for both: a card's link opens the card, anything else opens the host's screens
if (isCardLink(location.hash)) void readCardLink(location.hash).then(card => root.append(playerView(card, location.hash)));
else startHost(root);

addEventListener("hashchange", e => {
  if (isCardLink(new URL(e.newURL).hash) || isCardLink(new URL(e.oldURL).hash)) location.reload();
});
