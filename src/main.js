import { request } from "./geometry-client.js";
import { MAX_CHARS, PLATE, SYMBOLS, normalizeText } from "./nameplate.js";
import { stlFileName, trianglesToStl } from "./stl.js";
import { createViewer } from "./viewer.js";

const $ = (selector) => document.querySelector(selector);
const input = $("#name");
const status = $("#status");
const download = $("#download");
const loading = $("#loading");

const COLORS = {
  Yellow: "#f2b632", White: "#eceeea", Red: "#c8321f", Blue: "#2465b8", Green: "#2f8a57", Black: "#2a2d2d",
};

let viewer;
try {
  viewer = createViewer($("#view"));
} catch {
  loading.textContent = "This browser can't show the 3D preview (WebGL is off). You can still download the STL.";
}

// --- state lives in the address bar, so a design can be shared as a link ----
const params = new URLSearchParams(location.hash.slice(1));
input.value = params.get("name") ?? "Home Lab";
$("#border").checked = params.get("border") !== "off";
const savedFit = document.querySelector(`input[name="fit"][value="${CSS.escape(params.get("fit") ?? "standard")}"]`);
if (savedFit) savedFit.checked = true;

const options = () => ({
  border: $("#border").checked,
  fit: document.querySelector('input[name="fit"]:checked').value,
});

function remember() {
  const next = new URLSearchParams({ name: input.value });
  const { border, fit } = options();
  if (!border) next.set("border", "off");
  if (fit !== "standard") next.set("fit", fit);
  history.replaceState(null, "", `#${next}`);
}

$("#hint").textContent =
  `Up to ${MAX_CHARS} characters: letters, numbers, spaces and ${[...SYMBOLS].join(" ")}`;

// --- build on every change; only the latest answer is shown -----------------
let latest = 0;
let current = null;

async function rebuild() {
  const turn = ++latest;
  current = null;
  download.disabled = true;
  remember();

  const length = [...normalizeText(input.value)].length;
  $("#count").textContent = `${length} / ${MAX_CHARS}`;
  $("#meter").style.width = `${Math.min(100, (length / MAX_CHARS) * 100)}%`;
  $(".meter").classList.toggle("over", length > MAX_CHARS);

  try {
    const plate = await request("plate", { text: input.value, options: options() });
    if (turn !== latest) return;
    const empty = !plate.ok && !plate.text;
    input.setAttribute("aria-invalid", String(!plate.ok && !empty));
    status.classList.toggle("error", !plate.ok && !empty);
    if (!plate.ok) {
      status.textContent = plate.error;
      $("#size").textContent = "";
      return;
    }
    status.textContent = plate.scale < 0.995
      ? `Letters shrunk to ${Math.round(plate.scale * 100)}% to fit the ${PLATE.maxLength} mm limit.`
      : "";
    const mm = (n) => Math.round(n);
    $("#size").textContent =
      `${mm(plate.length)} × ${mm(plate.height)} × 19 mm, including the clips`;
    current = plate;
    download.disabled = false;
    viewer?.setPlate(plate.triangles, plate);
    if (viewer) loading.hidden = true;
  } catch (error) {
    if (turn !== latest) return;
    status.classList.add("error");
    status.textContent = "Something went wrong building the nameplate. Reload the page to try again.";
    console.error(error);
  }
}

function save(buffer, name) {
  const url = URL.createObjectURL(new Blob([buffer], { type: "model/stl" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

input.addEventListener("input", rebuild);
$("#border").addEventListener("change", rebuild);
for (const radio of document.querySelectorAll('input[name="fit"]')) radio.addEventListener("change", rebuild);

$("#controls").addEventListener("submit", (event) => {
  event.preventDefault();
  if (current) save(trianglesToStl(current.triangles), stlFileName(current.text));
});

$("#test-clip").addEventListener("click", async () => {
  const { fit } = options();
  const { triangles } = await request("clip", { options: { fit } });
  save(trianglesToStl(triangles), `test-clip-${fit}.stl`);
});

// --- preview controls -------------------------------------------------------
for (const button of document.querySelectorAll("[data-view]")) {
  button.addEventListener("click", () => viewer?.view(button.dataset.view));
}

let panelLoaded = false;
$("#panel").addEventListener("change", async ({ target }) => {
  if (!viewer) return;
  if (!panelLoaded) {
    viewer.setPanel((await request("panel")).triangles);
    panelLoaded = true;
  }
  viewer.showPanel(target.checked);
});

for (const [name, color] of Object.entries(COLORS)) {
  const label = document.createElement("label");
  label.title = name;
  const radio = Object.assign(document.createElement("input"), { type: "radio", name: "color", checked: name === "Yellow" });
  radio.setAttribute("aria-label", name);
  radio.addEventListener("change", () => viewer?.setColor(color));
  const dot = document.createElement("span");
  dot.style.background = color;
  label.append(radio, dot);
  $(".swatches").append(label);
}

rebuild();
