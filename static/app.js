const DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const state = {
  data: null,
  currentDay: getTodayKey(),
  lastDeletedLink: null,
  selectedAnime: null,
  search: "",
  loaded: false,
  view: "calendar",
  followedFilter: "all",
  linkEditMode: false,
  linkEditor: {
    mode: "add",
    source: "custom",
    index: null,
  },
  modalDescriptionOpen: false,
};

const els = {
  undoDeleteLinkBtn: document.getElementById("undoDeleteLinkBtn"),
  toggleModalDescBtn: document.getElementById("toggleModalDescBtn"),
  daysNav: document.getElementById("daysNav"),
  animeGrid: document.getElementById("animeGrid"),
  followedGrid: document.getElementById("followedGrid"),
  dayTitle: document.getElementById("dayTitle"),
  animeCount: document.getElementById("animeCount"),
  followedCount: document.getElementById("followedCount"),
  searchInput: document.getElementById("searchInput"),
  statusText: document.getElementById("statusText"),
  modal: document.getElementById("animeModal"),
  backdrop: document.getElementById("modalBackdrop"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  modalImage: document.getElementById("modalImage"),
  modalTitle: document.getElementById("modalTitle"),
  modalMeta: document.getElementById("modalMeta"),
  modalDesc: document.getElementById("modalDesc"),
  linksList: document.getElementById("linksList"),
  followBtn: document.getElementById("followBtn"),
  calendarTab: document.getElementById("calendarTab"),
  followedTab: document.getElementById("followedTab"),
  calendarView: document.getElementById("calendarView"),
  followedView: document.getElementById("followedView"),

  toggleLinkEditBtn: document.getElementById("toggleLinkEditBtn"),
  openAddLinkBtn: document.getElementById("openAddLinkBtn"),
  linkEditHint: document.getElementById("linkEditHint"),

  linkEditorBackdrop: document.getElementById("linkEditorBackdrop"),
  linkEditorModal: document.getElementById("linkEditorModal"),
  closeLinkEditorBtn: document.getElementById("closeLinkEditorBtn"),
  linkEditorTitle: document.getElementById("linkEditorTitle"),
  linkEditorSubtitle: document.getElementById("linkEditorSubtitle"),
  linkEditorName: document.getElementById("linkEditorName"),
  linkEditorUrl: document.getElementById("linkEditorUrl"),
  saveLinkBtn: document.getElementById("saveLinkBtn"),
  cancelLinkBtn: document.getElementById("cancelLinkBtn"),
};

const STORAGE_KEYS = {
  followed: "anime_calendar_followed",
  customLinks: "anime_custom_links",
  linkOverrides: "anime_link_overrides",
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  bindEvents();
  renderDaysNav();
  await loadData();
  render();
  setInterval(refreshData, 10 * 60 * 1000);
}

function bindEvents() {
  // SEARCH
  if (els.searchInput) {
    els.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value.trim().toLowerCase();
      render();
    });
  }

  if (els.undoDeleteLinkBtn) {
  els.undoDeleteLinkBtn.addEventListener("click", restoreDeletedLink);
}

  // TABS
  if (els.calendarTab) {
    els.calendarTab.addEventListener("click", () => setView("calendar"));
  }

  if (els.followedTab) {
    els.followedTab.addEventListener("click", () => setView("followed"));
  }

  // MODAL CLOSE
  if (els.closeModalBtn) {
    els.closeModalBtn.addEventListener("click", closeModal);
  }

  if (els.backdrop) {
    els.backdrop.addEventListener("click", closeModal);
  }

  // FOLLOW BUTTON (MODAL)
  if (els.followBtn) {
    els.followBtn.addEventListener("click", () => {
      if (!state.selectedAnime) return;
      toggleFollow(state.selectedAnime);
      updateFollowButton();
      render();
    });
  }

  // DESCRIPTION TOGGLE
  if (els.toggleModalDescBtn) {
    els.toggleModalDescBtn.addEventListener("click", () => {
      if (!state.selectedAnime) return;
      state.modalDescriptionOpen = !state.modalDescriptionOpen;
      updateModalDescriptionVisibility();
    });
  }

  // LINK EDIT MODE
  if (els.toggleLinkEditBtn) {
    els.toggleLinkEditBtn.addEventListener("click", toggleLinkEditMode);
  }

  if (els.openAddLinkBtn) {
    els.openAddLinkBtn.addEventListener("click", openAddLinkEditor);
  }

  if (els.linksList) {
    els.linksList.addEventListener("click", handleLinksListClick);
  }

  // LINK EDITOR ACTIONS
  if (els.saveLinkBtn) {
    els.saveLinkBtn.addEventListener("click", saveLinkEditor);
  }

  if (els.cancelLinkBtn) {
    els.cancelLinkBtn.addEventListener("click", closeLinkEditor);
  }

  if (els.closeLinkEditorBtn) {
    els.closeLinkEditorBtn.addEventListener("click", closeLinkEditor);
  }

  if (els.linkEditorBackdrop) {
    els.linkEditorBackdrop.addEventListener("click", closeLinkEditor);
  }

  // FILTERS (delegado global)
  document.addEventListener("click", (e) => {
    const filterBtn = e.target.closest("[data-followed-filter]");
    if (filterBtn) {
      state.followedFilter = filterBtn.dataset.followedFilter;
      render();
    }
  });

  // ESC key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeLinkEditor();
      closeModal();
    }
  });
}



function setView(view) {
  state.view = view;
  renderView();
  render();
}

function renderView() {
  const isCalendar = state.view === "calendar";

  if (els.calendarView) {
    els.calendarView.classList.toggle("hidden", !isCalendar);
    els.calendarView.style.display = isCalendar ? "block" : "none";
  }

  if (els.followedView) {
    els.followedView.classList.toggle("hidden", isCalendar);
    els.followedView.style.display = isCalendar ? "none" : "block";
  }

  if (els.daysNav) {
    els.daysNav.classList.toggle("hidden", !isCalendar);
    els.daysNav.style.display = isCalendar ? "flex" : "none";
  }

  if (els.calendarTab) {
    els.calendarTab.classList.toggle("active", isCalendar);
  }

  if (els.followedTab) {
    els.followedTab.classList.toggle("active", !isCalendar);
  }

  if (els.calendarTab) {
  els.calendarTab.classList.toggle("tab-big", isCalendar);
  els.calendarTab.classList.toggle("tab-small", !isCalendar);
}

if (els.followedTab) {
  els.followedTab.classList.toggle("tab-big", !isCalendar);
  els.followedTab.classList.toggle("tab-small", isCalendar);
}
}

function getTodayKey() {
  return DAYS[new Date().getDay()];
}

function getTomorrowKey() {
  const order = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const todayIndex = order.indexOf(getTodayKey());
  return order[(todayIndex + 1) % 7];
}

function isThisWeekDay(dayKey) {
  const order = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const todayIndex = order.indexOf(getTodayKey());
  const dayIndex = order.indexOf(dayKey);
  if (todayIndex === -1 || dayIndex === -1) return false;
  return dayIndex >= todayIndex;
}

async function loadData() {
  setStatus("Cargando datos...");
  try {
    const res = await fetch(`/api/anime?t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const payload = await res.json();
    state.data = payload;
    state.loaded = true;

    setStatus(`Actualizado: ${formatNow(payload.updatedAt)}`);
  } catch (err) {
    console.error(err);
    state.data = { days: emptyDays() };
    state.loaded = true;
    setStatus("No se pudo cargar el backend.");
  }
}

async function refreshData() {
  await loadData();
  render();
}

function renderDaysNav() {
  const order = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

  els.daysNav.innerHTML = order
    .map(
      (key) => `
    <button class="day-btn ${key === state.currentDay ? "active" : ""}" data-day="${key}">
      ${capitalize(key)}
      ${key === getTodayKey() ? '<span class="today-badge">HOY</span>' : ""}
    </button>
  `
    )
    .join("");

  els.daysNav.querySelectorAll(".day-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.currentDay = btn.dataset.day;
      render();
    });
  });
}

function render() {
  renderView();
  updateFollowedNavButton();

  if (state.view === "calendar") {
    renderCalendar();
  } else {
    renderFollowed();
  }
}

function renderCalendar() {
  renderDaysNav();

  const dayLabel = capitalize(state.currentDay);
  const items = getFilteredItems(state.currentDay);

  els.dayTitle.textContent = `${dayLabel} - Estrenos`;
  els.animeCount.textContent = `${items.length} anime${items.length === 1 ? "" : "s"}`;

  if (!state.loaded) {
    els.animeGrid.innerHTML = `<div class="empty-state">Cargando...</div>`;
    return;
  }

  if (!items.length) {
    els.animeGrid.innerHTML = `<div class="empty-state">No hay animes para mostrar en este día.</div>`;
    return;
  }

  els.animeGrid.innerHTML = items.map((anime) => cardTemplate(anime, "calendar")).join("");

  els.animeGrid.querySelectorAll("[data-card-id]").forEach((card) => {
    card.addEventListener("click", () => {
      const anime = findAnimeById(card.dataset.cardId);
      if (anime) openModal(anime);
    });
  });

    els.animeGrid.querySelectorAll("[data-follow-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const anime = findAnimeById(btn.dataset.followId);
      if (anime) toggleFollow(anime);
      render();
    });
  });
}

function renderFollowed() {
  updateFollowedFilterButtons();

  const followed = getFollowedList();
  const filtered = followed.filter((anime) => {
    const title = (anime.title || "").toLowerCase();
    const matchesSearch = !state.search || title.includes(state.search);
    const matchesFilter = matchFollowedFilter(anime);
    return matchesSearch && matchesFilter;
  });

  els.followedCount.textContent = `${filtered.length} anime${filtered.length === 1 ? "" : "s"}`;

  if (!filtered.length) {
    els.followedGrid.innerHTML = `<div class="empty-state">No seguís animes con ese filtro.</div>`;
    return;
  }

  els.followedGrid.innerHTML = filtered.map((anime) => cardTemplate(anime, "followed")).join("");

  els.followedGrid.querySelectorAll("[data-followed-card-id]").forEach((card) => {
    card.addEventListener("click", () => {
      const anime = getFollowedList().find((a) => String(a.id) === String(card.dataset.followedCardId));
      if (anime) openModal(anime);
    });
  });

  els.followedGrid.querySelectorAll("[data-unfollow-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      removeFollowById(btn.dataset.unfollowId);
      render();
    });
  });
}

function updateFollowedFilterButtons() {
  document.querySelectorAll("[data-followed-filter]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.followedFilter === state.followedFilter);
  });
}

function matchFollowedFilter(anime) {
  const day = anime.day || "";
  if (state.followedFilter === "all") return true;
  if (state.followedFilter === "today") return day === getTodayKey();
  if (state.followedFilter === "tomorrow") return day === getTomorrowKey();
  if (state.followedFilter === "week") return isThisWeekDay(day);
  return true;
}

function getFilteredItems(dayKey) {
  const items = state.data?.days?.[dayKey] || [];
  if (!state.search) return items;

  return items.filter((anime) => {
    const title = (anime.title || "").toLowerCase();
    return title.includes(state.search);
  });
}

function cardTemplate(anime, mode = "calendar") {
  const isFollowed = isFollowedAnime(anime.id);
  const isToday = (anime.day || "") === getTodayKey();
  const followedClass = mode === "calendar" && isFollowed ? " followed-card" : "";

  const followButton =
    mode === "calendar"
      ? `
        <button class="pill ${isFollowed ? "followed" : ""}" data-follow-id="${escapeAttr(anime.id)}">
          ${isFollowed ? "★ Siguiendo" : "☆ Seguir"}
        </button>
      `
      : `
        <button class="pill followed" data-unfollow-id="${escapeAttr(anime.id)}">
          ★ Quitar
        </button>
      `;

  const cardIdAttr =
    mode === "calendar"
      ? `data-card-id="${escapeHtml(anime.id)}"`
      : `data-followed-card-id="${escapeHtml(anime.id)}"`;

  const dayLine =
    mode === "followed" && anime.day
      ? `<p class="card-meta">Sale el ${capitalize(anime.day)}</p>`
      : "";

  return `
    <article class="card${followedClass}" ${cardIdAttr}>
      <div class="poster-wrap">
        <img src="${escapeAttr(anime.image)}" alt="${escapeAttr(anime.title)}" loading="lazy">
        <span class="badge">Episodio ${escapeHtml(anime.episode)}</span>
        ${isToday ? '<span class="card-today-badge">Hoy</span>' : ""}
        ${mode === "calendar" && isFollowed ? '<span class="followed-chip">★ </span>' : ""}
      </div>

      <h3 class="card-title">${escapeHtml(anime.title)}</h3>
      ${dayLine}

      <div class="card-actions">
        ${followButton}
      </div>
    </article>
  `;
}

function openModal(anime) {
  state.selectedAnime = anime;
  state.linkEditMode = false;
  state.modalDescriptionOpen = false;
  renderAnimeModal();
}

function renderAnimeModal() {
  if (!state.selectedAnime) return;

  const anime = state.selectedAnime;

  els.modalImage.src = anime.image;
  els.modalImage.alt = anime.title;
  els.modalTitle.textContent = anime.title;
  els.modalMeta.textContent = anime.day
    ? `Sale el ${capitalize(anime.day)} • Episodio ${anime.episode}`
    : `Episodio ${anime.episode}`;
  els.modalDesc.textContent = anime.description || "Sin descripción disponible.";
  updateModalDescriptionVisibility();

  els.linksList.innerHTML = renderLinksMarkup(getDisplayedLinks(anime));
  updateUndoDeleteButton();

  syncLinkToolbar();

  els.backdrop.classList.remove("hidden");
  els.modal.classList.remove("hidden");
}

function syncLinkToolbar() {
  if (els.toggleLinkEditBtn) {
    els.toggleLinkEditBtn.textContent = state.linkEditMode ? "✓ Salir de edición" : "✎ Editar links";
  }

  if (els.linkEditHint) {
    els.linkEditHint.classList.toggle("hidden", !state.linkEditMode);
  }
}

function updateModalDescriptionVisibility() {
  if (!els.toggleModalDescBtn || !els.modalDesc) return;

  els.modalDesc.classList.toggle("hidden", !state.modalDescriptionOpen);
  els.toggleModalDescBtn.textContent = state.modalDescriptionOpen
    ? "Ocultar descripción"
    : "Ver descripción";
}

function renderLinksMarkup(links) {
  if (!links.length) {
    return `<p class="empty-links">Todavía no hay links cargados.</p>`;
  }

  return links
    .map((link) => {
      const attrs = `data-link-source="${escapeAttr(link.source)}" data-link-index="${escapeAttr(
        String(link.index)
      )}"`;

      if (state.linkEditMode) {
        return `
          <div class="link-edit-group">
            <button type="button" class="link-btn link-edit-target" ${attrs} data-action="edit">
              <span class="link-edit-name">${escapeHtml(link.name || "Sin nombre")}</span>

              <span 
                class="link-action-icon link-action-icon-edit" 
                data-tooltip="Editar"
              >✎</span>

              <span 
                class="link-action-icon link-action-icon-delete"
                ${attrs}
                data-action="delete"
                data-tooltip="Borrar"
              >🗑</span>
            </button>
          </div>
        `;
      }

      return `
        <a class="link-btn" href="${escapeAttr(link.url)}" target="_blank" rel="noopener noreferrer" ${attrs}>
          ${escapeHtml(link.name || "Sin nombre")}
        </a>
      `;
    })
    .join("");
}

function handleLinksListClick(e) {
  if (!state.selectedAnime || !state.linkEditMode) return;

  const target = e.target.closest("[data-link-source][data-link-index][data-action]");
  if (!target) return;

  e.preventDefault();

  const links = getDisplayedLinks(state.selectedAnime);
  const link = links.find(
    (item) =>
      item.source === target.dataset.linkSource &&
      String(item.index) === String(target.dataset.linkIndex)
  );

  if (!link) return;

  if (target.dataset.action === "edit") {
    openLinkEditor({
      mode: "edit",
      source: link.source,
      index: link.index,
      link: {
        name: link.name,
        url: link.url,
      },
    });
    return;
  }

  if (target.dataset.action === "delete") {
    deleteDisplayedLink(link);
    renderAnimeModal();
  }
}

function deleteDisplayedLink(link) {
  if (!state.selectedAnime) return;

  const animeId = String(state.selectedAnime.id);

  if (link.source === "custom") {
    const store = getCustomLinksStore();
    const list = store[animeId] || [];
    const removed = list.splice(link.index, 1)[0];

    store[animeId] = list;
    saveCustomLinksStore(store);

    state.lastDeletedLink = {
      animeId,
      source: "custom",
      index: link.index,
      link: removed || { name: link.name, url: link.url },
      previousOverride: null,
    };

    updateUndoDeleteButton();
    return;
  }

  if (link.source === "default") {
    const store = getLinkOverridesStore();
    if (!store[animeId]) store[animeId] = {};

    const previousOverride = store[animeId][String(link.index)] || null;
    store[animeId][String(link.index)] = { deleted: true };
    saveLinkOverridesStore(store);

    state.lastDeletedLink = {
      animeId,
      source: "default",
      index: link.index,
      link: { name: link.name, url: link.url },
      previousOverride,
    };

    updateUndoDeleteButton();
  }
}

function restoreDeletedLink() {
  const deleted = state.lastDeletedLink;
  if (!deleted) return;

  if (deleted.source === "custom") {
    const store = getCustomLinksStore();
    const list = store[deleted.animeId] || [];
    list.splice(deleted.index, 0, deleted.link);
    store[deleted.animeId] = list;
    saveCustomLinksStore(store);
  }

  if (deleted.source === "default") {
    const store = getLinkOverridesStore();
    if (!store[deleted.animeId]) store[deleted.animeId] = {};

    if (deleted.previousOverride) {
      store[deleted.animeId][String(deleted.index)] = deleted.previousOverride;
    } else {
      delete store[deleted.animeId][String(deleted.index)];
    }

    if (Object.keys(store[deleted.animeId]).length === 0) {
      delete store[deleted.animeId];
    }

    saveLinkOverridesStore(store);
  }

  state.lastDeletedLink = null;
  updateUndoDeleteButton();
  renderAnimeModal();
}

function updateUndoDeleteButton() {
  if (!els.undoDeleteLinkBtn) return;
  els.undoDeleteLinkBtn.classList.toggle("hidden", !state.lastDeletedLink);
}


function openAddLinkEditor() {
  if (!state.selectedAnime) return;

  openLinkEditor({
    mode: "add",
    source: "custom",
    index: null,
    link: { name: "", url: "" },
  });
}

function toggleLinkEditMode() {
  if (!state.selectedAnime) return;

  state.linkEditMode = !state.linkEditMode;
  renderAnimeModal();
}

function openLinkEditor({ mode, source, index, link }) {
  if (!state.selectedAnime) return;

  state.linkEditor = {
    mode,
    source,
    index,
  };

  els.linkEditorTitle.textContent =
    mode === "add" ? "Agregar link personalizado" : "Editar link personalizado";

  els.linkEditorSubtitle.textContent =
    mode === "add"
      ? "Poné el nombre de la página y la URL completa."
      : "Cambiá el nombre y la URL del botón seleccionado.";

  els.linkEditorName.value = link?.name || "";
  els.linkEditorUrl.value = link?.url || "";
  els.saveLinkBtn.textContent = mode === "add" ? "Agregar" : "Guardar cambios";

  els.linkEditorBackdrop.classList.remove("hidden");
  els.linkEditorModal.classList.remove("hidden");

  setTimeout(() => {
    els.linkEditorName.focus();
  }, 0);
}

function closeLinkEditor() {
  if (els.linkEditorBackdrop) {
    els.linkEditorBackdrop.classList.add("hidden");
  }
  if (els.linkEditorModal) {
    els.linkEditorModal.classList.add("hidden");
  }
}

function saveLinkEditor() {
  if (!state.selectedAnime) return;

  const name = els.linkEditorName.value.trim();
  const url = els.linkEditorUrl.value.trim();

  if (!name || !url) return;

  const animeId = String(state.selectedAnime.id);

  if (state.linkEditor.mode === "add") {
    const store = getCustomLinksStore();
    if (!store[animeId]) store[animeId] = [];
    store[animeId].push({ name, url });
    saveCustomLinksStore(store);
  } else if (state.linkEditor.source === "custom") {
    const store = getCustomLinksStore();
    const list = store[animeId] || [];
    if (typeof state.linkEditor.index === "number" && list[state.linkEditor.index]) {
      list[state.linkEditor.index] = { name, url };
      store[animeId] = list;
      saveCustomLinksStore(store);
    }
  } else if (state.linkEditor.source === "default") {
    const store = getLinkOverridesStore();
    if (!store[animeId]) store[animeId] = {};
    store[animeId][String(state.linkEditor.index)] = { name, url };
    saveLinkOverridesStore(store);
  }

  closeLinkEditor();
  renderAnimeModal();
}

function closeModal() {
  state.selectedAnime = null;
  state.linkEditMode = false;
  closeLinkEditor();
  els.backdrop.classList.add("hidden");
  els.modal.classList.add("hidden");
  state.lastDeletedLink = null;
  updateUndoDeleteButton();
}

function updateFollowButton() {
  if (!state.selectedAnime) return;

  els.followBtn.textContent = isFollowedAnime(state.selectedAnime.id)
    ? "★ Dejar de seguir"
    : "★ Seguir anime";
}

function toggleFollow(anime) {
  const followed = getFollowedList();
  const key = String(anime.id);

  const exists = followed.some((x) => String(x.id) === key);
  if (exists) {
    saveFollowedList(followed.filter((x) => String(x.id) !== key));
    return;
  }

  followed.push({
    id: String(anime.id),
    title: anime.title,
    day: anime.day || "",
    episode: anime.episode,
    image: anime.image,
    description: anime.description || "Anime",
    links: anime.links || [],
    airingAt: anime.airingAt || new Date().toISOString(),
  });

  saveFollowedList(followed);
}

function removeFollowById(id) {
  const followed = getFollowedList().filter((x) => String(x.id) !== String(id));
  saveFollowedList(followed);
}

function isFollowedAnime(id) {
  return getFollowedList().some((x) => String(x.id) === String(id));
}

function getFollowedList() {
  const raw = safeParseJSON(localStorage.getItem(STORAGE_KEYS.followed), []);

  return raw.map((anime) => {
    if (!anime.day) {
      const fromCalendar = findAnimeById(anime.id);
      if (fromCalendar) {
        return {
          ...anime,
          day: fromCalendar.day || "",
          image: anime.image || fromCalendar.image || "",
          episode: anime.episode || fromCalendar.episode || "?",
          links: anime.links || fromCalendar.links || [],
        };
      }
    }
    return anime;
  });
}

function saveFollowedList(list) {
  localStorage.setItem(STORAGE_KEYS.followed, JSON.stringify(list));
}

function getCustomLinksStore() {
  return safeParseJSON(localStorage.getItem(STORAGE_KEYS.customLinks), {});
}

function saveCustomLinksStore(data) {
  localStorage.setItem(STORAGE_KEYS.customLinks, JSON.stringify(data));
}

function getLinkOverridesStore() {
  return safeParseJSON(localStorage.getItem(STORAGE_KEYS.linkOverrides), {});
}

function saveLinkOverridesStore(data) {
  localStorage.setItem(STORAGE_KEYS.linkOverrides, JSON.stringify(data));
}

function getDisplayedLinks(anime) {
  const animeId = String(anime.id);
  const baseLinks = Array.isArray(anime.links) ? anime.links : [];
  const customStore = getCustomLinksStore();
  const overrideStore = getLinkOverridesStore();

  const overrides = overrideStore[animeId] || {};
  const customs = customStore[animeId] || [];

  const defaultLinks = baseLinks
    .map((link, index) => {
      const override = overrides[String(index)];

      if (override && override.deleted) {
        return null;
      }

      if (override && override.name && override.url) {
        return {
          name: override.name,
          url: override.url,
          source: "default",
          index,
        };
      }

      return {
        name: link.name,
        url: link.url,
        source: "default",
        index,
      };
    })
    .filter(Boolean);

  const customLinks = customs.map((link, index) => ({
    name: link.name,
    url: link.url,
    source: "custom",
    index,
  }));

  return [...defaultLinks, ...customLinks];
}

function findAnimeById(id) {
  const all = Object.values(state.data.days).flat();
  return all.find((anime) => String(anime.id) === String(id));
}

function emptyDays() {
  return {
    lunes: [],
    martes: [],
    miércoles: [],
    jueves: [],
    viernes: [],
    sábado: [],
    domingo: [],
  };
}

function formatNow(iso) {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function setStatus(text) {
  els.statusText.textContent = text;
}

function safeParseJSON(raw, fallback) {
  try {
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed;
    return fallback;
  } catch {
    return fallback;
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}


document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("bgParticles");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  let particles = [];
  let animationId;

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    createParticles();
  }

  function createParticles() {
    const count = Math.floor((canvas.width * canvas.height) / 18000);
    particles = [];

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2.2 + 0.6,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        alpha: Math.random() * 0.5 + 0.2,
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;

      ctx.beginPath();
      ctx.fillStyle = `rgba(139, 92, 246, ${p.alpha})`;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    drawLines();
    animationId = requestAnimationFrame(draw);
  }

  function drawLines() {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i];
        const b = particles[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 140) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(217, 70, 239, ${0.12 * (1 - dist / 140)})`;
          ctx.lineWidth = 1;
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
  }

  window.addEventListener("resize", resizeCanvas);

  resizeCanvas();
  draw();

  window.addEventListener("beforeunload", () => {
    cancelAnimationFrame(animationId);
  });
});

document.addEventListener("mousemove", (e) => {
  const x = (e.clientX / window.innerWidth - 0.5) * 2;
  const y = (e.clientY / window.innerHeight - 0.5) * 2;

  document.documentElement.style.setProperty("--px", x.toFixed(4));
  document.documentElement.style.setProperty("--py", y.toFixed(4));
});

document.addEventListener("mouseleave", () => {
  document.documentElement.style.setProperty("--px", "0");
  document.documentElement.style.setProperty("--py", "0");
});

function updateFollowedNavButton() {
  const btn = document.getElementById("followedTab");
  if (!btn) return;

  const list = getFollowedList();
  btn.classList.toggle("has-items", list.length > 0);
}