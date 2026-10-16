// Opening lab: a preview harness for the title reveal, reachable only at ?lab=1.
// It exists so the opening variants can be judged by eye, side by side, instead of
// from a written description. Nothing here loads on the shipping path.

export const VARIANT_LIST = [
  { id: "chamber", name: "Title chamber", note: "Fly through a room built only for the title" },
  { id: "wordmark", name: "Wordmark in scene", note: "Lumen Well as light in the chamber, not type over it" },
  { id: "exit", name: "Exit choreography", note: "The card retires in reverse as the board takes over" },
  { id: "swell", name: "Audio swell", note: "A chord that resolves on the beat the title lands" },
  { id: "parallax", name: "Pointer parallax", note: "The card drifts against the scene as you move" },
];

export function readVariants() {
  const params = new URLSearchParams(location.search);
  // The approved production opening is the title chamber with its authored exit.
  // Lab URLs remain explicit so every other treatment can still be compared.
  const active = params.has("lab")
    ? new Set((params.get("v") || "").split(",").filter(Boolean))
    : new Set(["chamber", "exit"]);
  const state = {};
  VARIANT_LIST.forEach((variant) => { state[variant.id] = active.has(variant.id); });
  return state;
}

export function createLab({ state, onReplay }) {
  const panel = document.createElement("aside");
  panel.className = "lab";
  panel.innerHTML = `
    <header>
      <p class="lab-title">Opening lab</p>
      <p class="lab-note">Toggle a variant, then replay. Combine freely.</p>
    </header>
    <ul class="lab-list">
      ${VARIANT_LIST.map((variant) => `
        <li>
          <label>
            <input type="checkbox" class="switch switch--sm" data-variant="${variant.id}" ${state[variant.id] ? "checked" : ""} />
            <span><strong>${variant.name}</strong><small>${variant.note}</small></span>
          </label>
        </li>`).join("")}
    </ul>
    <div class="lab-actions">
      <button type="button" class="ghost-button" data-lab="replay">Replay opening</button>
      <button type="button" class="ghost-button" data-lab="clear">Clear all</button>
    </div>
    <p class="lab-share" data-lab="share"></p>
  `;
  document.getElementById("app").append(panel);

  const share = panel.querySelector("[data-lab=share]");
  const sync = () => {
    const active = Object.keys(state).filter((id) => state[id]);
    const query = `?lab=1${active.length ? `&v=${active.join(",")}` : ""}`;
    history.replaceState(null, "", query);
    share.textContent = active.length ? `Showing: ${active.join(", ")}` : "Showing: the current opening";
  };

  panel.addEventListener("change", (event) => {
    const box = event.target.closest("[data-variant]");
    if (!box) return;
    state[box.dataset.variant] = box.checked;
    sync();
    onReplay();
  });

  panel.addEventListener("click", (event) => {
    const action = event.target.closest("[data-lab]")?.dataset.lab;
    if (action === "replay") onReplay();
    if (action === "clear") {
      Object.keys(state).forEach((id) => { state[id] = false; });
      panel.querySelectorAll("[data-variant]").forEach((box) => { box.checked = false; });
      sync();
      onReplay();
    }
  });

  sync();
}
