// Baukasten auf der Webseiten-Seite: ändert nur die Vorschau im Browser,
// es wird nichts gespeichert oder übertragen.
(() => {
  const builder = document.querySelector("[data-builder]");
  if (!builder) return;
  const en = document.documentElement.lang === "en";
  const T = en
    ? {
        fallback: "Your name",
        kinds: {
          venue: ["Good evening. We have a table for you.", "Book a table", ["Menu", "Hours", "Directions"]],
          trade: ["Solid work, done on time.", "Request a quote", ["Services", "Projects", "Area"]],
          club: ["Together on the pitch. And off it.", "Join a session", ["Teams", "Fixtures", "Join us"]],
          portfolio: ["My work at a glance.", "Get in touch", ["Work", "About", "Contact"]]
        },
        message: (d) =>
          `My idea from the site builder:\nName: ${d.name}\nType: ${d.kind}\nColour: ${d.color}\nStyle: ${d.tone}, ${d.corners}\n\n`
      }
    : {
        fallback: "Dein Name",
        kinds: {
          venue: ["Guten Abend. Dein Tisch ist frei.", "Tisch anfragen", ["Karte", "Zeiten", "Anfahrt"]],
          trade: ["Saubere Arbeit, pünktlich fertig.", "Angebot anfragen", ["Leistungen", "Projekte", "Gebiet"]],
          club: ["Zusammen auf dem Platz. Und danach.", "Probetraining", ["Teams", "Spielplan", "Mitmachen"]],
          portfolio: ["Meine Arbeiten auf einen Blick.", "Kontakt", ["Projekte", "Über mich", "Kontakt"]]
        },
        message: (d) =>
          `Meine Idee aus dem Baukasten:\nName: ${d.name}\nArt: ${d.kind}\nFarbe: ${d.color}\nStil: ${d.tone}, ${d.corners}\n\n`
      };
  const mock = builder.querySelector("[data-mock]");
  const part = (name) => mock.querySelector(`[data-mock-${name}]`);
  const nameInput = builder.querySelector("[data-name]");
  const chosen = (name) => builder.querySelector(`input[name="${name}"]:checked`);
  const label = (name) => chosen(name).closest("label").textContent.trim();
  const slug = (value) =>
    value
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const update = () => {
    const name = nameInput.value.trim() || T.fallback;
    ["kind", "color", "tone", "corners", "view"].forEach((key) => {
      mock.dataset[key] = chosen(key).value;
    });
    const [claim, action, tiles] = T.kinds[mock.dataset.kind];
    part("url").textContent = `www.${slug(name) || "website"}.de`;
    part("name").textContent = name;
    part("claim").textContent = claim;
    part("action").textContent = action;
    part("tiles").querySelectorAll("span").forEach((tile, i) => {
      tile.textContent = tiles[i];
    });
  };
  builder.addEventListener("input", update);

  let filled = "";
  builder.querySelector("[data-use]").addEventListener("click", () => {
    const message = document.querySelector("#message");
    const box = document.querySelector('input[name="Position"]');
    const idea = T.message({
      name: nameInput.value.trim() || "–",
      kind: label("kind"),
      color: label("color"),
      tone: label("tone"),
      corners: label("corners")
    });
    if (box) box.checked = true;
    // Eigenen Text der Besucher behalten, nur die Idee austauschen.
    message.value = idea + (filled && message.value.startsWith(filled) ? message.value.slice(filled.length) : message.value);
    filled = idea;
  });
  update();
})();
