export class Renderer {
  constructor() {
    const urlParams = new URLSearchParams(window.location.search);
    this.data = {
      meta: {
        chapter: urlParams.get("chapter"),
        id: urlParams.get("id"),
        pageType: document.body.dataset.pageType || "default",
        level: document.body.dataset.level || "environment",
      },
    };
    if (!this.data.meta.id || !this.data.meta.chapter) {
      throw new Error("Character ID or chapter not specified in URL parameters");
    }
    this._levels = {
      order: ["fiction", "trait", "skill", "strain", "injury", "combat", "environment"],
      fiction: ["avatar", "bio", "tasks"],
      trait: ["stats"],
      skill: ["skills"],
      strain: ["strain"],
      injury: ["injury"],
      combat: ["combat"],
      environment: ["environment"],
    };
    this._ready = false;
    this._initPromise = null;
  }

  async init() {
    if (this._initPromise) return this._initPromise;

    this._initPromise = (async () => {
      const meta = await fetch("../data/meta.json")
        .then((r) => r.json())
        .then((m) => m[this.data.meta.chapter]);

      const character = await fetch(`../data/characters/${this.data.meta.id}.json`)
        .then((r) => r.json())
        .then(({ $schema, ...rest }) => rest);

      const char_class = await fetch(
        `../data/schemas/classes/class-${character.class}.json`
      ).then((r) => r.json());

      const char_species = await fetch(
        `../data/schemas/species/specie-${character.species}.json`
      ).then((r) => r.json());

      const char_lineage = await fetch(
        `../data/schemas/lineages/lineage-${character.lineage}.json`
      ).then((r) => r.json());

      this.data.meta = {
        ...this.data.meta,
        ...meta,
        nowDate: new CDate(meta.nowDate),
        startDate: new CDate(meta.startDate),
      };

      this.data.character = {
        ...this.data.character,
        ...char_class.properties,
        class_display: char_class.properties.displayName,
        ...char_species.properties,
        species_display: char_species.properties.displayName,
        ...char_lineage.properties,
        lineage_display: char_lineage.properties.displayName,
        ...character,
        birthDate: new CDate(character.birthDate),
      };

      this.data.character.age = this.data.character.birthDate.yearsPassed(
        this.data.meta.nowDate
      );

      this.data.character.armorClass =
        this.data.character.inventory?.equipped?.armor?.ac || 10;
      this.data.character.inventory?.equipped?.shield &&
        (this.data.character.armorClass += 2);

      this._ready = true;
    })();

    console.log("Renderer initialized\n", this);
    return this._initPromise;
  }

  _renderElement(element) {
    const renderPath = element.getAttribute("data-render");
    if (!renderPath) {
      console.log("renderPath undefined");
      return;
    }
    if (renderPath.indexOf("images") !== -1) {
      element.innerHTML = "";
      this.data.character.images?.forEach((imgSrc, i) => {
        const img = document.createElement("img");
        img.src = "/assets" + imgSrc;
        img.alt = this.data.character.displayName || "Character Image";
        img.classList.add("avatar");
        element.appendChild(img);
        i !== 0 ? (img.hidden = true) : null;
        img.addEventListener("load", () => {
          this._renderElement(document.getElementById("figure"));
        });
      });
      element.addEventListener("click", () => {
        // remake to open in modal
        const imgs = [...element.querySelectorAll("img")];
        const currentImg = imgs.find((img) => !img.hidden);
        currentImg.hidden = true;
        const nextIndex = (imgs.indexOf(currentImg) + 1) % imgs.length;
        imgs[nextIndex].hidden = false;
      });
    } else if (renderPath.indexOf("inventory") !== -1 && this.data.character.inventory) {
      // equiped
      Object.entries(this.data.character.inventory.equipped).forEach((item) => {
        const container = document.createElement("div");
        const name = document.createElement("span");
        name.innerText = item[1].name;
        // const icon = document.createElement("img");
        // icon.src = item[1].img;
        // const description = document.createElement("p");
        // description.innerText = item[1].description;
        // container.appendChild(icon);
        container.appendChild(name);
        // container.appendChild(description);
        element.appendChild(container);
      });
      // purse
      Object.entries(this.data.character.inventory.purse).forEach((item) => {
        const container = document.createElement("div");
        const name = document.createElement("span");
        name.innerText = item[0];
        // const icon = document.createElement("img");
        // icon.src = item[1].img;
        const description = document.createElement("span");
        description.innerText = item[1];
        // container.appendChild(icon);
        container.appendChild(name);
        container.appendChild(description);
        element.appendChild(container);
      });
      // backpack
      this.data.character.inventory.backpack.forEach((item) => {
        const container = document.createElement("div");
        const name = document.createElement("span");
        name.innerText = item;
        // const icon = document.createElement("img");
        // icon.src = item[1].img;
        // const description = document.createElement("span");
        // description.innerText = item;
        // container.appendChild(icon);
        container.appendChild(name);
        // container.appendChild(description);
        element.appendChild(container);
      });
    } else if (renderPath === "figure") {
      fetch("../assets/figure-male.svg")
        .then((r) => r.text())
        .then((svgText) => {
          element.innerHTML = svgText;

          const svg = element.querySelector("svg");
          const avatarImg = document.querySelector("#avatar img");

          if (svg && avatarImg) {
            svg.style.height = avatarImg.clientHeight + "px";
          }
        });
    } else if (element.classList.contains("icon")) {
      element.innerHTML = "";
      const childElement = document.createElement("i");
      childElement.dataset.render = renderPath;
      element.appendChild(childElement);
      this._renderElement(childElement);
    } else if (renderPath.indexOf("character.proficiencies") !== -1) {
      if (
        this.data.character.proficiencies.some((a) => a === renderPath.split(".").pop())
      )
        element.style["text-decoration"] = "underline";
    } else {
      let value =
        this.resolvePath((renderPath + "_display").split(".")) ||
        this.resolvePath(renderPath.split("."));
      if (value === undefined) {
        console.log("value undefined for path:", renderPath);
        return;
      }
      if (!element.dataset.template) {
        element.dataset.template = element.innerText;
      }
      element.innerText = element.dataset.template
        ? `${element.dataset.template} ${value}`
        : value;
    }
  }

  _finishRender() {}

  async render(element = null) {
    if (!this._ready) {
      await this.init();
    }
    if (element !== null) {
      this._renderElement(element);
    } else {
      document.querySelectorAll("[data-render]").forEach((el) => this._renderElement(el));
    }
    this._finishRender();
  }

  resolvePath(path) {
    return path.reduce(
      (obj, key) => (obj && key in obj ? obj[key] : undefined),
      this.data
    );
  }
}

const jsonCache = new Map();

/**
 * Загружает JSON с дедупликацией запросов.
 * Один URL — один fetch на весь жизненный цикл страницы.
 */
export function loadJSONCached(path) {
  if (jsonCache.has(path)) {
    return jsonCache.get(path);
  }

  const promise = fetch(path).then((r) => {
    if (!r.ok) {
      throw new Error(`Failed to load ${path}: ${r.status}`);
    }
    return r.json();
  });

  jsonCache.set(path, promise);
  return promise;
}

/**
 * Опционально: ручной сброс кэша
 */
export function clearJSONCache() {
  jsonCache.clear();
}

export class CDate {
  static DAYS_IN_MONTH = 30;
  static MONTHS_IN_YEAR = 12;
  static DAYS_IN_YEAR = 360;

  static MONTH_NAMES = [
    "Стужи",
    "Льда",
    "Снега",
    "Земли",
    "Дождя",
    "Бутонов",
    "Солнца",
    "Колосьев",
    "Ночи",
    "Листвы",
    "Теней",
    "Даров",
  ];

  constructor(daysFromEpoch) {
    this._days = Math.trunc(daysFromEpoch);
    if (this._days < 1) this._days = 1;
  }

  // ---------- factories ----------
  static fromYMD(year, month, day) {
    year = Math.trunc(year);
    month = Math.trunc(month);
    day = Math.trunc(day);

    if (year < 0) year = 0;
    if (month < 1) month = 1;
    if (day < 1) day = 1;

    month = ((month - 1) % 12) + 1;
    day = ((day - 1) % 30) + 1;

    const days = year * 360 + (month - 1) * 30 + day;

    return new CDate(days);
  }

  // ---------- getters ----------
  getYear() {
    return Math.floor((this._days - 1) / 360);
  }

  getDayOfYear() {
    return ((this._days - 1) % 360) + 1;
  }

  getMonth() {
    return Math.floor((this.getDayOfYear() - 1) / 30) + 1;
  }

  getDay() {
    return ((this.getDayOfYear() - 1) % 30) + 1;
  }

  getMonthName() {
    return CDate.MONTH_NAMES[this.getMonth() - 1];
  }

  getDaysFromEpoch() {
    return this._days;
  }

  // ---------- arithmetic ----------
  addDays(n) {
    this._days += Math.trunc(n);
    if (this._days < 1) this._days = 1;
    return this;
  }

  subtractDays(n) {
    return this.addDays(-n);
  }

  addMonths(n) {
    return this.addDays(Math.trunc(n) * 30);
  }

  addYears(n) {
    return this.addDays(Math.trunc(n) * 360);
  }

  diffInDays(other) {
    return this._days - other._days;
  }

  yearsPassed(since) {
    let age = since.getYear() - this.getYear();
    if (since.getDayOfYear() < this.getDayOfYear()) age -= 1;
    return age;
  }

  // ---------- comparison ----------
  valueOf() {
    return this._days;
  }

  toString() {
    return `${this.getDay()} ${this.getMonthName()} ${this.getYear()}`;
  }
}
