const PLAYLIST_SOURCES = [
  {
    category: "Ads",
    listId: "PLDYCQXn2c8L1L6LPdsm6Uj62kp6Ntiu4w",
    seedVideoId: "UMaUYCifwfw",
  },
  {
    category: "Ads",
    listId: "PLycor1XF7S9HVMnWxndl27HgZJM5S8wRT",
    seedVideoId: "Rr_EBO1SlqY",
  },
  {
    category: "Movies",
    listId: "PLzuzwCUSxGGVqL-YhXh2X4dnIjhA7rrJh",
    seedVideoId: "TEEecPHbxMs",
  },
  {
    category: "Movies",
    listId: "PLzuzwCUSxGGU2XeQSww-Ol4Aof6aQ9cSf",
    seedVideoId: "Ck-fARZHjR8",
  },
  {
    category: "Movies",
    listId: "PLzuzwCUSxGGU4bkOtwi3PZ08c5qhpTjzs",
    seedVideoId: "wivmbRJcwIg",
  },
  {
    category: "Songs",
    listId: "PLMRKdK25AuPVjHl9Kdb-gkBy0Cm7Zi2xo",
    seedVideoId: "Xi6BjmipH58",
  },
  {
    category: "Songs",
    listId: "PL__GQ-SJLZE_zZruVwNS8xSeK6xYPAdh5",
    seedVideoId: "BE8_rNJOQ-0",
  },
  {
    category: "News",
    listId: "PLYSfYVdrOZviV4iuIUY7Rn9qkperq1dfe",
    seedVideoId: "TrJXXTgVf6k",
  },
  {
    category: "News",
    listId: "PL4gSUwMBf0L2oEG95bcHi8dQUaJzE28d6",
    seedVideoId: "qUV71PL--Zc",
  },
  {
    category: "Entertainment",
    listId: "PLbDMJn-43v6v8zDSccCRJ4eMNG5Grl1PD",
    seedVideoId: "3OgLQsVIsTA",
  },
  {
    category: "Entertainment",
    listId: "PLvjBSsDzZgktp-bHvsLsa4thCtcJWKWJ7",
    seedVideoId: "w8mINrNqSqw",
  },
  {
    category: "Entertainment",
    listId: "PLfWaa2ie6ZlI2IzXZBFQV1Vvy-3Nr-ImB",
    seedVideoId: "0xZbIRNRNNo",
  },
  {
    category: "Entertainment",
    listId: "PLfWaa2ie6ZlJAGxfS2HS6fR0VKok2OOEK",
    seedVideoId: "hWfrw94MP7Q",
  },
  {
    category: "Kids",
    listId: "PLTUMoXCXSL4UvGqtmmLqR29FG5e37j7mx",
    seedVideoId: "sx_Jhqz63s4",
  },
  {
    category: "Kids",
    listId: "PLwu5IxPmY8Cf6gf7N8Tc6o9yk4xTukQUk",
    seedVideoId: "k7ijzV2FjUk",
  },
];

const CATEGORY_ORDER = ["Ads", "Movies", "Songs", "News", "Entertainment", "Kids"];
const categories = CATEGORY_ORDER.filter((category) =>
  PLAYLIST_SOURCES.some((p) => p.category === category)
);

const elements = {
  screenContent: document.getElementById("screenContent"),
  screenVideo: document.getElementById("screenVideo"),
  screenPlayer: document.getElementById("screenPlayer"),
  screenLogo: document.getElementById("screenLogo"),
  screenTitle: document.getElementById("screenTitle"),
  screenMeta: document.getElementById("screenMeta"),
  static: document.getElementById("static"),

  powerBtn: document.getElementById("powerBtn"),
  menuBtn: document.getElementById("menuBtn"),
  chUp: document.getElementById("chUp"),
  chDown: document.getElementById("chDown"),
  volUp: document.getElementById("volUp"),
  volDown: document.getElementById("volDown"),

  volumeFill: document.getElementById("volumeFill"),
  volumeValue: document.getElementById("volumeValue"),
  channelStatus: document.getElementById("channelStatus"),

  randomBtn: document.getElementById("randomBtn"),
  muteBtn: document.getElementById("muteBtn"),

  headerFilters: document.getElementById("headerFilters"),
  guide: document.getElementById("guide"),
  toggleGuide: document.getElementById("toggleGuide"),
  closeGuide: document.getElementById("closeGuide"),
  filters: document.getElementById("filters"),
  selectAll: document.getElementById("selectAll"),
  selectNone: document.getElementById("selectNone"),
  channelGrid: document.getElementById("channelGrid"),

  playlistProbe: document.getElementById("playlistProbe"),
};

const selectedCategories = new Set(categories);
const playlistCache = new Map();

let powerOn = false;
let channelIndex = 0;
let volume = 60;
let muted = false;

let player = null;
let playerReady = false;
let probePlayer = null;
let probeReady = false;
let ytInitDone = false;
let ytApiFailed = false;

let activeChannels = [];
let tunedVideoId = null;
let pendingVideoId = null;
let errorStreak = 0;

let refreshNeeded = false;
let refreshing = false;
let retuneAfterRefresh = false;

const getPlaylistLoadProgress = () => {
  const listIds = selectedPlaylistIds();
  const total = listIds.length;
  let loaded = 0;
  listIds.forEach((id) => {
    if (playlistCache.get(id)?.status === "loaded") {
      loaded += 1;
    }
  });
  return { loaded, total };
};

const pad3 = (value) => String(value).padStart(3, "0");
const isFileProtocol = () => window.location && window.location.protocol === "file:";

const getQueryParam = (url, key) => {
  if (!url || typeof url !== "string") {
    return null;
  }
  const match = url.match(new RegExp(`[?&]${key}=([^&]+)`));
  return match ? decodeURIComponent(match[1]) : null;
};

const currentChannel = () => {
  if (activeChannels.length === 0) {
    return null;
  }
  const idx =
    ((channelIndex % activeChannels.length) + activeChannels.length) %
    activeChannels.length;
  return activeChannels[idx];
};

const updateChannelStatus = () => {
  if (!powerOn) {
    elements.channelStatus.textContent = "Power Off";
    return;
  }

  if (selectedCategories.size === 0) {
    elements.channelStatus.textContent = "Select a category";
    return;
  }

  const progress = getPlaylistLoadProgress();

  if (activeChannels.length === 0) {
    if (!probeReady) {
      elements.channelStatus.textContent = "Loading player...";
      return;
    }
    if (progress.total > 0 && progress.loaded < progress.total) {
      elements.channelStatus.textContent = `Indexing playlists ${progress.loaded}/${progress.total}...`;
      return;
    }
    elements.channelStatus.textContent = "No videos found for selection";
    return;
  }

  const idx =
    ((channelIndex % activeChannels.length) + activeChannels.length) %
    activeChannels.length;
  const channel = activeChannels[idx];
  const suffix =
    progress.total > 0 && progress.loaded < progress.total
      ? ` · indexing ${progress.loaded}/${progress.total}`
      : "";
  elements.channelStatus.textContent = `CH ${pad3(idx + 1)}/${pad3(activeChannels.length)} · ${channel.category}${suffix}`;
};

const updateVolume = () => {
  const displayVolume = muted ? 0 : volume;
  elements.volumeFill.style.width = `${displayVolume}%`;
  elements.volumeValue.textContent = String(displayVolume);

  if (playerReady && player) {
    if (muted) {
      player.mute();
    } else {
      player.unMute();
      player.setVolume(volume);
    }
  }

  updateChannelStatus();
};

const setScreenMessage = (title, meta) => {
  elements.screenLogo.textContent = "MY RETRO TV";
  elements.screenTitle.textContent = title;
  elements.screenMeta.textContent = meta;
  elements.screenContent.style.display = "flex";
  elements.screenContent.style.opacity = 0.75;
};

const stopPlayback = () => {
  tunedVideoId = null;
  pendingVideoId = null;
  if (playerReady && player) {
    try {
      player.stopVideo();
    } catch {
      // Ignore.
    }
  }
};

const loadVideo = (videoId) => {
  if (!videoId) {
    return;
  }
  if (!playerReady || !player) {
    pendingVideoId = videoId;
    return;
  }

  try {
    player.loadVideoById({ videoId, startSeconds: 0 });
  } catch {
    // Ignore.
  }

  if (muted) {
    player.mute();
  } else {
    player.unMute();
    player.setVolume(volume);
  }
};

const updateScreen = () => {
  if (!powerOn) {
    setScreenMessage("Power Off", "Press Power to begin");
    elements.static.style.opacity = 0;
    elements.screenVideo.style.opacity = 0;
    stopPlayback();
    updateChannelStatus();
    return;
  }

  if (ytApiFailed) {
    setScreenMessage(
      "YouTube Blocked",
      "Disable adblock / tracking protection, and open via http://localhost:8000"
    );
    elements.static.style.opacity = 0.25;
    elements.screenVideo.style.opacity = 0;
    stopPlayback();
    updateChannelStatus();
    return;
  }

  if (selectedCategories.size === 0) {
    setScreenMessage("No Categories", "Tick a category to watch");
    elements.static.style.opacity = 0.25;
    elements.screenVideo.style.opacity = 0;
    stopPlayback();
    updateChannelStatus();
    return;
  }

  const channel = currentChannel();
  if (!channel) {
    if (!probeReady) {
      setScreenMessage("Loading...", "Preparing the player");
    } else {
      setScreenMessage("No Videos", "Try selecting more playlists");
    }
    elements.static.style.opacity = 0.25;
    elements.screenVideo.style.opacity = 0;
    stopPlayback();
    updateChannelStatus();
    return;
  }

  if (!playerReady) {
    const hint = isFileProtocol()
      ? "Tip: open via http://localhost:8000 (not by double-clicking index.html)"
      : "Starting YouTube...";
    setScreenMessage("Loading Player...", hint);
    elements.static.style.opacity = 0.25;
    elements.screenVideo.style.opacity = 0;
    updateChannelStatus();
    return;
  }

  elements.screenContent.style.display = "none";
  elements.screenVideo.style.opacity = 1;

  updateChannelStatus();

  if (tunedVideoId === channel.videoId) {
    return;
  }

  tunedVideoId = channel.videoId;
  errorStreak = 0;

  // Briefly boost static during channel switch so the previous frame doesn't linger.
  elements.static.style.opacity = 0.55;
  loadVideo(channel.videoId);
  setTimeout(() => {
    if (powerOn) {
      elements.static.style.opacity = 0.25;
    }
  }, 650);
};

const cycleChannel = (direction) => {
  if (activeChannels.length === 0) {
    return;
  }
  channelIndex = (channelIndex + direction + activeChannels.length) % activeChannels.length;
  tunedVideoId = null;
  updateScreen();
};

const randomChannel = () => {
  if (activeChannels.length === 0) {
    return;
  }
  channelIndex = Math.floor(Math.random() * activeChannels.length);
  tunedVideoId = null;
  updateScreen();
};

const toggleMute = () => {
  muted = !muted;
  elements.muteBtn.textContent = muted ? "Unmute" : "Mute";
  updateVolume();
};

const adjustVolume = (delta) => {
  volume = Math.max(0, Math.min(100, volume + delta));
  muted = false;
  elements.muteBtn.textContent = "Mute";
  updateVolume();
};

const toggleGuide = (show) => {
  if (show) {
    elements.guide.classList.add("active");
  } else {
    elements.guide.classList.remove("active");
  }
};

const selectedPlaylistIds = () =>
  PLAYLIST_SOURCES.filter((p) => selectedCategories.has(p.category)).map((p) => p.listId);

const buildActiveChannels = () => {
  const result = [];
  const seen = new Set();

  categories.forEach((category) => {
    if (!selectedCategories.has(category)) {
      return;
    }

    PLAYLIST_SOURCES.filter((p) => p.category === category).forEach((source) => {
      const cached = playlistCache.get(source.listId);
      const ids =
        cached?.status === "loaded" && Array.isArray(cached.videoIds) && cached.videoIds.length > 0
          ? cached.videoIds
          : [source.seedVideoId];
      ids.forEach((videoId) => {
        if (!videoId || seen.has(videoId)) {
          return;
        }
        seen.add(videoId);
        result.push({ category, videoId, listId: source.listId });
      });
    });
  });

  return result;
};

const getCategoryVideoCount = (category) => {
  const seen = new Set();
  PLAYLIST_SOURCES.filter((p) => p.category === category).forEach((source) => {
    const cached = playlistCache.get(source.listId);
    const ids =
      cached?.status === "loaded" && Array.isArray(cached.videoIds) && cached.videoIds.length > 0
        ? cached.videoIds
        : [source.seedVideoId];
    ids.forEach((id) => {
      if (id) {
        seen.add(id);
      }
    });
  });
  return seen.size;
};

const getCategoryPlaylistProgress = (category) => {
  const sources = PLAYLIST_SOURCES.filter((p) => p.category === category);
  const total = sources.length;
  const loaded = sources.filter(
    (s) => playlistCache.get(s.listId)?.status === "loaded"
  ).length;
  return { loaded, total };
};

const updateChannelGrid = () => {
  elements.channelGrid.innerHTML = "";

  categories.forEach((category) => {
    const card = document.createElement("div");
    card.className = "channel-card";

    const selected = selectedCategories.has(category);
    const count = getCategoryVideoCount(category);
    const progress = getCategoryPlaylistProgress(category);

    const status =
      progress.total === 0
        ? "No playlists"
        : progress.loaded === progress.total
          ? `${count} videos indexed`
          : `Indexing... (${progress.loaded}/${progress.total})`;

    card.innerHTML = `
      <strong>${category}</strong>
      <span>${selected ? "Selected" : "Not selected"}</span>
      <span>${status}</span>
    `;

    elements.channelGrid.appendChild(card);
  });
};

const fetchPlaylistVideoIds = (listId) =>
  new Promise((resolve) => {
    if (!probeReady || !probePlayer) {
      resolve([]);
      return;
    }

    try {
      probePlayer.cuePlaylist({
        listType: "playlist",
        list: listId,
        index: 0,
      });
    } catch {
      resolve([]);
      return;
    }

    const startedAt = Date.now();
    const poll = () => {
      if (!probeReady || !probePlayer) {
        resolve([]);
        return;
      }

      let loadedListId = null;
      let ids = null;

      try {
        loadedListId = getQueryParam(probePlayer.getVideoUrl?.(), "list");
      } catch {
        loadedListId = null;
      }

      try {
        ids = probePlayer.getPlaylist?.();
      } catch {
        ids = null;
      }

      if (loadedListId === listId && Array.isArray(ids) && ids.length > 0) {
        resolve(ids);
        return;
      }

      if (Date.now() - startedAt > 12000) {
        resolve([]);
        return;
      }

      setTimeout(poll, 200);
    };

    poll();
  });

const ensurePlaylistLoaded = async (listId) => {
  const cached = playlistCache.get(listId);
  if (cached?.status === "loaded") {
    return cached.videoIds;
  }
  if (cached?.status === "loading" && cached.promise) {
    return cached.promise;
  }

  const promise = (async () => {
    const ids = await fetchPlaylistVideoIds(listId);
    const unique = Array.from(new Set(ids)).filter(Boolean);
    playlistCache.set(listId, { status: "loaded", videoIds: unique });
    return unique;
  })();

  playlistCache.set(listId, { status: "loading", videoIds: [], promise });
  return promise;
};

const requestRefresh = (retune) => {
  refreshNeeded = true;
  if (retune) {
    retuneAfterRefresh = true;
  }
  // Immediately populate channels from seed videos so playback starts right away.
  activeChannels = buildActiveChannels();
  if (retuneAfterRefresh) {
    channelIndex = 0;
    tunedVideoId = null;
  } else if (tunedVideoId) {
    const idx = activeChannels.findIndex((c) => c.videoId === tunedVideoId);
    if (idx >= 0) {
      channelIndex = idx;
    }
  }
  updateChannelGrid();
  updateChannelStatus();
  updateScreen();
  void refreshActiveChannels();
};

const refreshActiveChannels = async () => {
  if (refreshing) {
    return;
  }
  if (!probeReady) {
    return;
  }

  refreshing = true;
  try {
    while (refreshNeeded) {
      refreshNeeded = false;
      const listIds = selectedPlaylistIds();

      // Ensure the UI isn't blocked while indexing.
      activeChannels = buildActiveChannels();
      updateChannelGrid();
      updateChannelStatus();
      updateScreen();

      for (const listId of listIds) {
        if (refreshNeeded) {
          break;
        }
        // eslint-disable-next-line no-await-in-loop
        await ensurePlaylistLoaded(listId);
        if (refreshNeeded) {
          break;
        }
        activeChannels = buildActiveChannels();
        if (!retuneAfterRefresh && tunedVideoId) {
          const idx = activeChannels.findIndex((c) => c.videoId === tunedVideoId);
          if (idx >= 0) {
            channelIndex = idx;
          } else {
            channelIndex = Math.min(channelIndex, Math.max(0, activeChannels.length - 1));
          }
        }
        updateChannelGrid();
        updateChannelStatus();
      }

      activeChannels = buildActiveChannels();
      errorStreak = 0;

      if (retuneAfterRefresh) {
        channelIndex = 0;
        tunedVideoId = null;
        retuneAfterRefresh = false;
      }

      updateChannelGrid();
      updateVolume();
      updateScreen();
    }
  } finally {
    refreshing = false;
    updateChannelStatus();
  }
};

const applyCategoryChange = (category, checked) => {
  if (checked) {
    selectedCategories.add(category);
  } else {
    selectedCategories.delete(category);
  }

  channelIndex = 0;
  tunedVideoId = null;
  updateFilters();
  updateChannelGrid();
  requestRefresh(powerOn);
  updateScreen();
};

const updateFilters = () => {
  elements.filters.innerHTML = "";
  elements.headerFilters.innerHTML = "";

  categories.forEach((category) => {
    const label = document.createElement("label");
    label.className = "filter";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = selectedCategories.has(category);
    input.addEventListener("change", () => applyCategoryChange(category, input.checked));
    label.appendChild(input);
    label.appendChild(document.createTextNode(category));
    elements.filters.appendChild(label);

    const headerLabel = document.createElement("label");
    const headerInput = document.createElement("input");
    headerInput.type = "checkbox";
    headerInput.checked = selectedCategories.has(category);
    headerInput.addEventListener("change", () =>
      applyCategoryChange(category, headerInput.checked)
    );
    headerLabel.appendChild(headerInput);
    headerLabel.appendChild(document.createTextNode(category));
    elements.headerFilters.appendChild(headerLabel);
  });
};

const setPower = (on) => {
  powerOn = on;
  if (powerOn) {
    requestRefresh(true);
  } else {
    stopPlayback();
  }
  updateScreen();
};

const setupActions = () => {
  elements.powerBtn.addEventListener("click", () => setPower(!powerOn));
  elements.menuBtn.addEventListener("click", () => toggleGuide(true));
  elements.chUp.addEventListener("click", () => cycleChannel(1));
  elements.chDown.addEventListener("click", () => cycleChannel(-1));
  elements.volUp.addEventListener("click", () => adjustVolume(10));
  elements.volDown.addEventListener("click", () => adjustVolume(-10));
  elements.randomBtn.addEventListener("click", randomChannel);
  elements.muteBtn.addEventListener("click", toggleMute);
  elements.toggleGuide.addEventListener("click", () => toggleGuide(true));
  elements.closeGuide.addEventListener("click", () => toggleGuide(false));

  elements.selectAll.addEventListener("click", () => {
    categories.forEach((category) => selectedCategories.add(category));
    channelIndex = 0;
    tunedVideoId = null;
    updateFilters();
    updateChannelGrid();
    requestRefresh(powerOn);
    updateScreen();
  });

  elements.selectNone.addEventListener("click", () => {
    selectedCategories.clear();
    channelIndex = 0;
    tunedVideoId = null;
    updateFilters();
    updateChannelGrid();
    requestRefresh(powerOn);
    updateScreen();
  });

  elements.guide.addEventListener("click", (event) => {
    if (event.target === elements.guide) {
      toggleGuide(false);
    }
  });
};

const init = () => {
  updateFilters();
  updateChannelGrid();
  updateVolume();
  setupActions();
  updateScreen();
};

init();

const initYouTubePlayers = () => {
  if (ytInitDone) {
    return;
  }
  if (!window.YT || !window.YT.Player) {
    return;
  }
  ytInitDone = true;

  const defaultVideoId = "UMaUYCifwfw";
  const origin =
    window.location.origin && window.location.origin !== "null"
      ? window.location.origin
      : undefined;

  player = new YT.Player(elements.screenPlayer, {
    width: "100%",
    height: "100%",
    videoId: defaultVideoId,
    host: "https://www.youtube-nocookie.com",
    playerVars: {
      autoplay: 1,
      controls: 1,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      mute: 1,
      ...(origin ? { origin } : {}),
    },
    events: {
      onReady: () => {
        playerReady = true;
        updateVolume();
        updateScreen();
        if (pendingVideoId) {
          const next = pendingVideoId;
          pendingVideoId = null;
          tunedVideoId = null;
          loadVideo(next);
        }
      },
      onStateChange: (event) => {
        if (event.data === YT.PlayerState.PLAYING) {
          errorStreak = 0;
          elements.static.style.opacity = 0.25;
        }
      },
      onError: () => {
        if (!powerOn || activeChannels.length === 0) {
          return;
        }

        errorStreak += 1;
        elements.channelStatus.textContent = "Embed blocked (skipping...)";

        const maxSkips = Math.min(activeChannels.length, 20);
        if (errorStreak >= maxSkips) {
          elements.channelStatus.textContent =
            "Many videos blocked by embed. Try other playlists.";
          return;
        }

        setTimeout(() => {
          cycleChannel(1);
        }, 700);
      },
    },
  });

  probePlayer = new YT.Player(elements.playlistProbe, {
    width: "1",
    height: "1",
    videoId: defaultVideoId,
    host: "https://www.youtube-nocookie.com",
    playerVars: {
      autoplay: 0,
      controls: 0,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      mute: 1,
      ...(origin ? { origin } : {}),
    },
    events: {
      onReady: () => {
        probeReady = true;
        // If the user has already powered on or changed categories, refresh now.
        if (powerOn || refreshNeeded) {
          requestRefresh(powerOn);
        }
        updateChannelGrid();
        updateChannelStatus();
        updateScreen();
      },
    },
  });
};

window.onYouTubeIframeAPIReady = initYouTubePlayers;

// In some environments, the API callback can fire before our script assigns it.
// Poll for YT.Player as a fallback and surface a helpful message if blocked.
const waitForYouTube = () => {
  const startedAt = Date.now();
  const tick = () => {
    if (ytInitDone) {
      return;
    }
    if (window.YT && window.YT.Player) {
      initYouTubePlayers();
      return;
    }
    if (Date.now() - startedAt > 10000) {
      ytApiFailed = true;
      updateScreen();
      return;
    }
    setTimeout(tick, 250);
  };
  tick();
};

waitForYouTube();
