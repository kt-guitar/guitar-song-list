const songList = document.getElementById("songList");
const summary = document.getElementById("summary");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const lastUpdated = document.getElementById("lastUpdated");

const collapsedAlbums = new Set();
const selectedDifficulties = new Set();

function setupDifficultyFilter() {
  const filter = document.createElement("div");
  filter.className = "difficulty-filter";
  const label = document.createElement("span");
  label.id = "difficultyFilterLabel";
  label.textContent = "難しさ目安で絞り込み";

  const buttons = document.createElement("div");
  buttons.className = "difficulty-filter-buttons";
  buttons.setAttribute("role", "group");
  buttons.setAttribute("aria-labelledby", label.id);

  const options = [0, 1, 2, 3, 4, 5];
  const controls = options.map(value => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "difficulty-filter-button";
    button.textContent = value === 0 ? "すべて" : "★" + value;
    button.setAttribute("aria-label", value === 0 ? "すべての難しさ" : "難しさ " + value);
    button.setAttribute("aria-pressed", String(value === 0));
    button.addEventListener("click", () => {
      if (value === 0) {
        selectedDifficulties.clear();
      } else if (selectedDifficulties.has(value)) {
        selectedDifficulties.delete(value);
      } else {
        selectedDifficulties.add(value);
      }
      controls.forEach((control, index) => {
        const active = index === 0
          ? selectedDifficulties.size === 0
          : selectedDifficulties.has(options[index]);
        control.setAttribute("aria-pressed", String(active));
      });
      // 絞り込んだ曲がすぐに見えるようにする。
      collapsedAlbums.clear();
      render();
    });
    buttons.appendChild(button);
    return button;
  });
  filter.append(label, buttons);
  document.querySelector(".controls").appendChild(filter);
}

sortSelect.innerHTML = `
  <option value="album">アルバム順</option>
  <option value="title">曲名順</option>
  <option value="difficulty-asc">難しさ：易しい順</option>
  <option value="difficulty-desc">難しさ：難しい順</option>
  <option value="date-desc">投稿日：新しい順</option>
  <option value="date-asc">投稿日：古い順</option>
`;
sortSelect.value = "album";

function isPosted(song) {
  return Boolean(song.date);
}

function formatDate(dateString) {
  if (!dateString) return "—";
  return dateString.replaceAll("-", "/");
}

function difficultyStars(value) {
  if (!value) return "—";
  return "★".repeat(value) + "☆".repeat(5 - value);
}

function albumIndex(album) {
  const index = albumOrder.indexOf(album);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

function originalIndex(song) {
  return songs.indexOf(song);
}

function normalize(text) {
  return String(text).toLocaleLowerCase("ja");
}

function compareByOriginalOrder(a, b) {
  const albumCompare = albumIndex(a.album) - albumIndex(b.album);
  if (albumCompare !== 0) return albumCompare;
  return originalIndex(a) - originalIndex(b);
}

function getVisibleSongs() {
  const keyword = normalize(searchInput.value.trim());

  const result = songs.filter((song) => {
    const matchesSearch =
      keyword === "" ||
      normalize(song.title).includes(keyword) ||
      normalize(song.album).includes(keyword);

    const matchesDifficulty =
      selectedDifficulties.size === 0 || selectedDifficulties.has(song.difficulty);

    return matchesSearch && matchesDifficulty;
  });

  const sortType = sortSelect.value;

  result.sort((a, b) => {
    if (sortType === "album") {
      return compareByOriginalOrder(a, b);
    }

    if (sortType === "title") {
      const titleCompare = a.title.localeCompare(b.title, "ja");
      return titleCompare !== 0 ? titleCompare : compareByOriginalOrder(a, b);
    }

    if (sortType === "difficulty-asc" || sortType === "difficulty-desc") {
      const aDifficulty = typeof a.difficulty === "number" ? a.difficulty : null;
      const bDifficulty = typeof b.difficulty === "number" ? b.difficulty : null;

      if (aDifficulty === null && bDifficulty === null) {
        return compareByOriginalOrder(a, b);
      }
      if (aDifficulty === null) return 1;
      if (bDifficulty === null) return -1;

      if (aDifficulty !== bDifficulty) {
        return sortType === "difficulty-asc"
          ? aDifficulty - bDifficulty
          : bDifficulty - aDifficulty;
      }

      return compareByOriginalOrder(a, b);
    }

    if (sortType === "date-desc" || sortType === "date-asc") {
      const aDate = a.date ? new Date(a.date).getTime() : null;
      const bDate = b.date ? new Date(b.date).getTime() : null;

      if (aDate === null && bDate === null) {
        return compareByOriginalOrder(a, b);
      }
      if (aDate === null) return 1;
      if (bDate === null) return -1;

      if (aDate !== bDate) {
        return sortType === "date-desc" ? bDate - aDate : aDate - bDate;
      }

      return compareByOriginalOrder(a, b);
    }

    return compareByOriginalOrder(a, b);
  });

  return result;
}

function groupSongsByAlbum(visibleSongs) {
  const groups = new Map();

  visibleSongs.forEach((song) => {
    if (!groups.has(song.album)) {
      groups.set(song.album, []);
    }
    groups.get(song.album).push(song);
  });

  return groups;
}

function renderSummary() {
  const postedCount = songs.filter(isPosted).length;
  summary.textContent = `全${songs.length}曲中 ${postedCount}曲投稿済み`;

  if (!document.querySelector(".difficulty-note")) {
    const note = document.createElement("p");
    note.className = "difficulty-note";
    note.textContent =
      "※難しさ目安は、KT_Gtが実際に弾いた際の感覚をもとにしたあくまで主観的な目安になります。★が多いほど難しいと感じた曲です。";
    summary.insertAdjacentElement("afterend", note);
  }
}

function createCommentHtml(song) {
  return escapeHtml((song.comment || "").trim());
}

function createDateHtml(song) {
  return song.date
    ? escapeHtml(formatDate(song.date))
    : '<span class="no-date">—</span>';
}

function createDifficultyHtml(song) {
  return song.difficulty
    ? `<span class="difficulty-stars">${difficultyStars(song.difficulty)}</span>`
    : '<span class="no-difficulty">—</span>';
}

function createYoutubeHtml(song) {
  return song.youtube
    ? `<a class="youtube-link" href="${escapeAttribute(song.youtube)}" target="_blank" rel="noopener noreferrer">YouTube</a>`
    : '<span class="no-link">—</span>';
}

function createAlbumSongRow(song) {
  const tr = document.createElement("tr");
  tr.classList.toggle("no-comment", !(song.comment || "").trim());

  tr.innerHTML = `
    <td class="song-title">${escapeHtml(song.title)}</td>
    <td class="difficulty">${createDifficultyHtml(song)}</td>
    <td class="comment-cell">${createCommentHtml(song)}</td>
    <td class="date">${createDateHtml(song)}</td>
    <td class="video-cell">${createYoutubeHtml(song)}</td>
  `;

  return tr;
}

function createFlatSongRow(song) {
  const tr = document.createElement("tr");
  tr.classList.toggle("no-comment", !(song.comment || "").trim());

  tr.innerHTML = `
    <td class="song-title">${escapeHtml(song.title)}</td>
    <td class="album-cell">${escapeHtml(song.album)}</td>
    <td class="difficulty">${createDifficultyHtml(song)}</td>
    <td class="comment-cell">${createCommentHtml(song)}</td>
    <td class="date">${createDateHtml(song)}</td>
    <td class="video-cell">${createYoutubeHtml(song)}</td>
  `;

  return tr;
}

function createAlbumSection(album, albumSongs) {
  const allAlbumSongs = songs.filter((song) => song.album === album);
  const totalCount = allAlbumSongs.length;

  const section = document.createElement("section");
  section.className = "album";

  if (collapsedAlbums.has(album)) {
    section.classList.add("is-collapsed");
  }

  const headerButton = document.createElement("button");
  headerButton.className = "album-header";
  headerButton.type = "button";
  headerButton.setAttribute("aria-expanded", String(!collapsedAlbums.has(album)));

  headerButton.innerHTML = `
    <span class="album-title-wrap">
      <span class="chevron" aria-hidden="true"></span>
      <span class="album-name">${escapeHtml(album)}</span>
    </span>
    <span class="album-count">${albumSongs.length === totalCount ? `全${totalCount}曲` : `${albumSongs.length}/${totalCount}曲`}</span>
  `;

  headerButton.addEventListener("click", () => {
    if (collapsedAlbums.has(album)) {
      collapsedAlbums.delete(album);
    } else {
      collapsedAlbums.add(album);
    }
    render();
  });

  const tableWrap = document.createElement("div");
  tableWrap.className = "album-table-wrap";

  const table = document.createElement("table");
  table.className = "song-table album-song-table";

  table.innerHTML = `
    <colgroup><col><col><col><col><col></colgroup>
    <thead>
      <tr>
        <th>曲名</th>
        <th>難しさ目安</th>
        <th>コメント</th>
        <th>投稿日</th>
        <th>動画</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;

  const tbody = table.querySelector("tbody");
  albumSongs.forEach((song) => tbody.appendChild(createAlbumSongRow(song)));

  tableWrap.appendChild(table);
  section.append(headerButton, tableWrap);

  return section;
}

function createFlatList(visibleSongs) {
  const section = document.createElement("section");
  section.className = "flat-list";

  const tableWrap = document.createElement("div");
  tableWrap.className = "flat-table-wrap";

  const table = document.createElement("table");
  table.className = "song-table flat-song-table";

  table.innerHTML = `
    <colgroup><col><col><col><col><col><col></colgroup>
    <thead>
      <tr>
        <th>曲名</th>
        <th>アルバム</th>
        <th>難しさ目安</th>
        <th>コメント</th>
        <th>投稿日</th>
        <th>動画</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;

  const tbody = table.querySelector("tbody");
  visibleSongs.forEach((song) => tbody.appendChild(createFlatSongRow(song)));

  tableWrap.appendChild(table);
  section.appendChild(tableWrap);

  return section;
}

function renderAlbumMode(visibleSongs) {
  const groups = groupSongsByAlbum(visibleSongs);
  const groupEntries = [...groups.entries()];

  groupEntries.sort((a, b) => albumIndex(a[0]) - albumIndex(b[0]));

  groupEntries.forEach(([album, albumSongs]) => {
    songList.appendChild(createAlbumSection(album, albumSongs));
  });
}

function renderFlatMode(visibleSongs) {
  songList.appendChild(createFlatList(visibleSongs));
}

function render() {
  const visibleSongs = getVisibleSongs();
  songList.innerHTML = "";

  if (visibleSongs.length === 0) {
    songList.innerHTML = `<div class="empty-state">該当する曲がありません。</div>`;
    return;
  }

  if (sortSelect.value === "album") {
    renderAlbumMode(visibleSongs);
  } else {
    renderFlatMode(visibleSongs);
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

function escapeAttribute(value) {
  return escapeHtml(value);
}

searchInput.addEventListener("input", render);
sortSelect.addEventListener("change", render);

setupDifficultyFilter();
renderSummary();
render();

const latestPostDate = songs
  .filter(song => song.date)
  .map(song => song.date)
  .sort()
  .reverse()[0];

lastUpdated.textContent = latestPostDate
  ? formatDate(latestPostDate)
  : "—";
