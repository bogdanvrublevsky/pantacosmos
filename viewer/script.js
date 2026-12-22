import { CDate, loadJSONCached } from "./core.js";

function daysToDate(days) {
  const months =
    "Стужи|Льда|Снега|Земли|Дождя|Бутонов|Солнца|Колосьев|Ночи|Листвы|Теней|Даров".split(
      "|"
    );

  const year = Math.floor(days / 360);
  const dayOfYear = days % 360;

  const month = Math.floor(dayOfYear / 30);
  const day = (dayOfYear % 30) + 1;

  return {
    year,
    month,
    day,
    dayOfYear,
    monthName: months[month],
  };
}

async function loadCharacter(id) {
  const obj = await loadJSONCached(`./data/characters/${id}.json`);
  obj.id = id;

  const cls = await loadJSONCached(
    `./data/schemas/classes/class-${obj.class}.json`
  );
  obj.class_display = cls.properties.displayName;

  const lin = await loadJSONCached(
    `./data/schemas/lineages/lineage-${obj.lineage}.json`
  );
  obj.lineage_display = lin.properties.displayName;

  const sp = await loadJSONCached(
    `./data/schemas/species/specie-${obj.species}.json`
  );
  obj.species_display = sp.properties.displayName;

  return obj;
}

async function init() {
  const data = {};
  const index = await loadJSONCached("./data/index.json");
  if (!Array.isArray(index.characters)) return;

  data.characters = await Promise.all(index.characters.map((id) => loadCharacter(id)));
  data.meta = await loadJSONCached("./data/meta.json");

  const container = document.getElementById("characters");

  data.characters.forEach((char) => {
    const charDiv = document.createElement("div");
    charDiv.classList.add("fancy-border", "character-card");

    const date = new CDate(char.birthDate);
    const nowDate = new CDate(data.meta[char.chapter].nowDate);

    charDiv.innerHTML = `
      <img src="./assets${char.images[0]}" alt="${
      char.displayName
    }" class="character-img">
      <h2>${char.displayName}</h2>
      <p class="character-description">${char.species_display}, ${char.class_display}</p>
      <p class="character-description">${date.toString()} г. (возраст
      ${date.yearsPassed(nowDate)})</p>
      <a href="/character/?id=${char.id}&chapter=${
      char.chapter
    }" class="character-link">
        <i class="icon h-after animate"></i>
      </a>
    `;

    container.appendChild(charDiv);
  });
}

document.addEventListener("DOMContentLoaded", init);
