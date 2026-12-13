// ============================================================
// 원작: gabrielecirulli/2048 html_actuator.js (MIT)
// [요람에서 무덤까지] '나' 타일, 대시보드, 이름 입력, 엔딩, 에셋 플레이스홀더를 더했다.
// ============================================================
function HTMLActuator() {
  this.tileContainer    = document.querySelector(".tile-container");
  this.scoreContainer   = document.querySelector(".score-container");
  this.bestContainer    = document.querySelector(".best-container");
  this.messageContainer = document.querySelector(".game-message");

  // [요람에서 무덤까지]
  this.config           = LIFE_CONFIG;
  this.playerTile       = document.querySelector(".player-tile");
  this.startOverlay     = document.querySelector(".start-overlay");
  this.startForm        = document.querySelector(".start-form");
  this.nameInput        = document.querySelector(".name-input");
  this.endingOverlay    = document.querySelector(".ending-overlay");
  this.gameContainer    = document.querySelector(".game-container");
  this.crisisBanner     = document.querySelector(".crisis-banner");
  this.crisisHitUntil   = 0;
  this.dash = {
    name:     document.querySelector(".dash-name"),
    stage:    document.querySelector(".dash-stage"),
    bar:      document.querySelector(".dash-bar-fill"),
    barText:  document.querySelector(".dash-bar-text"),
    edible:   document.querySelector(".dash-edible"),
    timer:    document.querySelector(".dash-timer"),
    timerBar: document.querySelector(".dash-timer-fill"),
    elapsed:  document.querySelector(".dash-elapsed"),
    log:      document.querySelector(".dash-log")
  };

  this.score = 0;
  this.lastStageIndex = 0;

  this.assetOk = {};
  this.probeAssets();
}

// [요람에서 무덤까지] 에셋 파일이 있으면 그림을, 없으면 플레이스홀더(색 + 글자)를 쓴다.
HTMLActuator.prototype.probeAssets = function () {
  var self = this;
  var urls = [];
  Object.keys(this.config.events).forEach(function (v) { urls.push(self.config.events[v].asset); });
  this.config.stages.forEach(function (s) { urls.push(s.asset); });
  if (this.config.zzzAsset) urls.push(this.config.zzzAsset);
  urls.forEach(function (url) {
    var img = new Image();
    img.onload = function () { self.assetOk[url] = true; };
    img.src = url;
  });
};

HTMLActuator.prototype.makeVisual = function (url, label, className) {
  var frag = document.createDocumentFragment();
  if (this.assetOk[url]) {
    var img = document.createElement("img");
    img.src = url;
    img.className = "pixel-asset";
    img.alt = label;
    frag.appendChild(img);
  }
  var span = document.createElement("span");
  span.className = className + (this.assetOk[url] ? " has-asset" : "");
  span.textContent = label;
  frag.appendChild(span);
  return frag;
};

HTMLActuator.prototype.actuate = function (grid, metadata) {
  var self = this;

  // [요람에서 무덤까지] 지금 단계의 상한 사건 (R키로 경험할 수 있는 것) 표시용
  this.cap = metadata.life ? metadata.life.cap : 0;
  // [요람에서 무덤까지] 이스터에그 원작 모드: 그림 대신 숫자, 원작 색
  this.classic = !!(metadata.life && metadata.life.classic);
  document.body.classList[this.classic ? "add" : "remove"]("classic-mode");

  window.requestAnimationFrame(function () {
    self.clearContainer(self.tileContainer);

    grid.cells.forEach(function (column) {
      column.forEach(function (cell) {
        if (cell && !cell.isPlayer) {
          self.addTile(cell);
        }
      });
    });

    var life = metadata.life;

    // [요람에서 무덤까지] 경험한 타일: 제자리에서 줄어들며 사라진다.
    if (life.lastEvent && life.lastEvent.fed) {
      life.lastEvent.fed.forEach(function (t) { self.addTile(t, "tile-eaten"); });
    }

    self.updateScore(metadata.score);
    self.updateBestScore(metadata.bestScore);
    self.updatePlayer(life);
    self.updateDashboard(life);
    self.updateCrisis(life);

    if (metadata.terminated && life.result) {
      setTimeout(function () { self.showEnding(life, metadata.score); }, 900);
    }
  });
};

// Continues the game (both restart and keep playing)
HTMLActuator.prototype.continueGame = function () {
  this.clearMessage();
};

HTMLActuator.prototype.clearContainer = function (container) {
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }
};

HTMLActuator.prototype.addTile = function (tile, extraClass) {
  var self = this;

  var wrapper   = document.createElement("div");
  var inner     = document.createElement("div");
  var position  = tile.previousPosition || { x: tile.x, y: tile.y };
  var positionClass = this.positionClass(position);
  var ev        = this.config.events[tile.value];

  // We can't use classlist because it somehow glitches when replacing classes
  var classes = ["tile", "tile-" + tile.value, positionClass];
  if (extraClass) classes.push(extraClass);
  if (tile.blocked) classes.push("tile-blocked");
  if (tile.transformed) classes.push("tile-transformed");
  if (tile.value >= 512) classes.push("tile-dark");
  // [요람에서 무덤까지] 상한 사건(R키로 경험할 수 있음)은 빛난다.
  if (!extraClass && tile.value === this.cap) classes.push("tile-cap");

  this.applyClasses(wrapper, classes);

  inner.classList.add("tile-inner");
  if (this.classic) {
    // [요람에서 무덤까지] 이스터에그 원작 모드: 숫자만 (색은 원작 main.css)
    inner.appendChild(this.makeVisual(null, String(tile.value), "tile-label"));
  } else {
    // [요람에서 무덤까지] 그림을 불러오지 못하면 이벤트마다 다른 색 + 이름(임시 타일)
    if (!this.assetOk[ev.asset]) inner.style.background = ev.color;
    inner.appendChild(this.makeVisual(ev.asset, ev.name, "tile-label"));
  }

  if (tile.previousPosition) {
    // Make sure that the tile gets rendered in the previous position first
    window.requestAnimationFrame(function () {
      classes[2] = self.positionClass({ x: tile.x, y: tile.y });
      self.applyClasses(wrapper, classes); // Update the position
    });
  } else if (tile.mergedFrom) {
    classes.push("tile-merged");
    this.applyClasses(wrapper, classes);

    // Render the tiles that merged
    tile.mergedFrom.forEach(function (merged) {
      self.addTile(merged);
    });
  } else if (tile.isNew) {
    classes.push("tile-new");
    this.applyClasses(wrapper, classes);
  }

  // Add the inner part of the tile to the wrapper
  wrapper.appendChild(inner);

  // Put the tile on the board
  this.tileContainer.appendChild(wrapper);
};

HTMLActuator.prototype.applyClasses = function (element, classes) {
  element.setAttribute("class", classes.join(" "));
};

HTMLActuator.prototype.normalizePosition = function (position) {
  return { x: position.x + 1, y: position.y + 1 };
};

HTMLActuator.prototype.positionClass = function (position) {
  position = this.normalizePosition(position);
  return "tile-position-" + position.x + "-" + position.y;
};

HTMLActuator.prototype.updateScore = function (score) {
  this.clearContainer(this.scoreContainer);

  var difference = score - this.score;
  this.score = score;

  this.scoreContainer.textContent = this.score;

  if (difference > 0) {
    var addition = document.createElement("div");
    addition.classList.add("score-addition");
    addition.textContent = "+" + difference;

    this.scoreContainer.appendChild(addition);
  }
};

HTMLActuator.prototype.updateBestScore = function (bestScore) {
  this.bestContainer.textContent = bestScore;
};

HTMLActuator.prototype.message = function () {};
HTMLActuator.prototype.clearMessage = function () {};

// ---------------- [요람에서 무덤까지] '나' 타일 ----------------

HTMLActuator.prototype.updatePlayer = function (life) {
  var el = this.playerTile;
  this.clearContainer(el);
  var inner = document.createElement("div");
  inner.className = "player-inner";
  inner.appendChild(this.makeVisual(life.stage.asset, life.stage.name, "player-stage"));
  var name = document.createElement("span");
  name.className = "player-name";
  name.textContent = life.name || "나";
  inner.appendChild(name);
  el.appendChild(inner);

  var cls = ["player-tile"];
  if (life.lastEvent && life.lastEvent.grew && life.lastEvent.grew.length) cls.push("player-grew");
  else if (life.lastEvent && life.lastEvent.fed && life.lastEvent.fed.length) cls.push("player-fed");
  else if (life.lastEvent && life.lastEvent.hungry) cls.push("player-hungry");
  if (life.result === "success") cls.push("player-dead");
  el.setAttribute("class", cls.join(" "));
  this.setDozing(!!life.dozing && !life.result);
};

// [요람에서 무덤까지] 이스터에그 멍때리기: '나'가 꾸벅꾸벅 졸고, 말풍선(Zzz)이 뜬다.
HTMLActuator.prototype.setDozing = function (on) {
  var el = this.playerTile;
  if (!el) return;
  el.classList[on ? "add" : "remove"]("player-dozing");
  var z = el.querySelector(".zzz");
  if (on && !z) {
    z = document.createElement("div");
    z.className = "zzz";
    z.appendChild(this.makeVisual(this.config.zzzAsset, "Zzz", "zzz-label"));
    el.appendChild(z);
  } else if (!on && z) {
    el.removeChild(z);
  }
};

// ---------------- [요람에서 무덤까지] 대시보드 ----------------

HTMLActuator.prototype.formatTime = function (ms) {
  var s = Math.floor(ms / 1000);
  var m = Math.floor(s / 60);
  s = s % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
};

HTMLActuator.prototype.updateDashboard = function (life) {
  var d = this.dash;
  var events = this.config.events;
  if (d.name)  d.name.textContent  = life.name || "";
  if (d.stage) d.stage.textContent = life.stage.name;

  var span = life.to - life.from;
  var pct  = Math.max(0, Math.min(1, (life.growth - life.from) / span));
  if (d.bar) d.bar.style.width = (pct * 100) + "%";

  // R키로 경험할 수 있는 상한 사건: 그림으로 보여 준다.
  var ev = events[life.cap];
  var key = life.cap + (life.classic ? "-num" : this.assetOk[ev.asset] ? "-img" : "-txt");   // 그림이 늦게 불러와져도 다시 그림
  if (d.edible && d.edible.getAttribute("data-cap") !== key) {
    d.edible.setAttribute("data-cap", key);
    this.clearContainer(d.edible);
    d.edible.style.background = (life.classic || this.assetOk[ev.asset]) ? "" : ev.color;
    if (life.classic) d.edible.appendChild(this.makeVisual(null, String(life.cap), "tile-label"));
    else d.edible.appendChild(this.makeVisual(ev.asset, ev.name, "tile-label"));
    d.edible.title = ev.name;
  }

  this.updateTimer(life.nextTransformIn, life.elapsed);
};

// [요람에서 무덤까지] 변수 타이머는 화면에 표시하지 않는다. 위기 예고만 갱신한다.
HTMLActuator.prototype.updateTimer = function (remain, elapsed, pending) {
  if (pending !== undefined) this.showCrisisWarning(pending);
};

// ---------------- [요람에서 무덤까지] 인생의 큰 위기 ----------------

HTMLActuator.prototype.updateCrisis = function (life) {
  var self = this;
  var ev = life.lastEvent;
  if (ev && ev.crisis) {
    // 발동: 이름을 크게 띄우고, 판을 흔들며 타일이 천천히 뒤섞인다.
    this.crisisHitUntil = Date.now() + 1800;
    this.crisisBanner.className = "crisis-banner crisis-hit";
    this.crisisBanner.querySelector(".crisis-sub").textContent = "인생의 큰 위기";
    this.crisisBanner.querySelector(".crisis-name").textContent = ev.crisis;
    this.gameContainer.classList.add("crisis-shake");
    setTimeout(function () {
      self.gameContainer.classList.remove("crisis-shake");
    }, 900);
    setTimeout(function () {
      if (Date.now() >= self.crisisHitUntil) self.crisisBanner.className = "crisis-banner hidden";
    }, 1850);
    return;
  }
  this.showCrisisWarning(life.pendingCrisis);
};

HTMLActuator.prototype.showCrisisWarning = function (pending) {
  if (Date.now() < this.crisisHitUntil) return;          // 발동 연출 중
  if (!pending) {
    if (this.crisisBanner.className.indexOf("crisis-warning") >= 0) this.crisisBanner.className = "crisis-banner hidden";
    return;
  }
  this.crisisBanner.className = "crisis-banner crisis-warning";
  this.crisisBanner.querySelector(".crisis-sub").textContent = "인생의 큰 위기가 다가온다…";
  this.crisisBanner.querySelector(".crisis-name").textContent =
    pending.name + "  " + Math.ceil(pending.inMs / 1000);
};

// ---------------- [요람에서 무덤까지] 이름 입력 ----------------

// [요람에서 무덤까지] 일시정지 메뉴
HTMLActuator.prototype.showPause = function (on) {
  var o = document.querySelector(".pause-overlay");
  if (o) o.classList[on ? "remove" : "add"]("hidden");
};

HTMLActuator.prototype.bindStart = function (callback) {
  var self = this;
  var button = this.startForm.querySelector(".start-button");
  // 이름을 입력해야 시작 버튼이 눌린다.
  this.updateStartButton = function () {
    button.disabled = !self.nameInput.value.trim();
  };
  this.nameInput.addEventListener("input", this.updateStartButton);
  this.startForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!self.nameInput.value.trim()) {                  // 이름 없음: 시작하지 않고 칸을 흔든다
      self.nameInput.classList.remove("name-empty");
      void self.nameInput.offsetWidth;
      self.nameInput.classList.add("name-empty");
      self.nameInput.focus();
      return;
    }
    self.startOverlay.classList.add("hidden");
    self.nameInput.blur();
    self.showIntro(self.nameInput.value.trim(), function () { callback(self.nameInput.value); });
  });
  this.showStart("");
};

// [요람에서 무덤까지] 이름 입력 후, 게임 시작 전 안내 (배경·조작법)
HTMLActuator.prototype.showIntro = function (name, onStart) {
  var o = document.querySelector(".intro-overlay");
  if (!o) { onStart(); return; }
  o.querySelector(".intro-title").textContent = name + "의 인생";
  o.classList.remove("hidden");
  var btn = o.querySelector(".intro-start");
  btn.onclick = function () {
    o.classList.add("hidden");
    btn.onclick = null;
    onStart();
  };
  setTimeout(function () { btn.focus(); }, 150);   // Enter·Space로도 시작
};

HTMLActuator.prototype.showStart = function (prevName) {
  var intro = document.querySelector(".intro-overlay");
  if (intro) intro.classList.add("hidden");
  this.endingOverlay.classList.add("hidden");
  this.startOverlay.classList.remove("hidden");
  this.nameInput.value = prevName || "";
  var input = this.nameInput;
  if (this.updateStartButton) this.updateStartButton();
  setTimeout(function () { input.focus(); }, 50);
};

// ---------------- [요람에서 무덤까지] 엔딩 ----------------

HTMLActuator.prototype.showEnding = function (life, score) {
  var self = this;
  var cfg  = this.config;
  var o    = this.endingOverlay;
  o.querySelector(".ending-title").textContent = cfg.ending.title.replace("{name}", life.name);
  o.querySelector(".ending-message").textContent =
    life.result === "success" ? cfg.ending.success : cfg.ending.fail;
  o.setAttribute("class", "ending-overlay ending-" + life.result);
  o.querySelector(".ending-score").textContent = score.toLocaleString();

  var log = o.querySelector(".ending-log");
  this.clearContainer(log);
  var keys = Object.keys(life.fedLog).map(Number).sort(function (a, b) { return a - b; });
  if (!keys.length) {
    var li0 = document.createElement("li");
    li0.textContent = "—";
    log.appendChild(li0);
  }
  keys.forEach(function (v) {
    var li = document.createElement("li");
    li.textContent = cfg.events[v].name + " × " + life.fedLog[v];
    log.appendChild(li);
  });
  (life.crisisLog || []).forEach(function (name) {
    var li = document.createElement("li");
    li.className = "ending-crisis";
    li.textContent = "위기: " + name;
    log.appendChild(li);
  });
  // [요람에서 무덤까지] 이스터에그 첫사랑
  if (life.firstLove) {
    var lf = document.createElement("li");
    lf.className = "ending-firstlove";
    lf.textContent = cfg.firstLove.text;
    log.appendChild(lf);
  }

  var times = o.querySelector(".ending-times");
  this.clearContainer(times);
  var names = cfg.stages.map(function (s) { return s.name; }).concat(["죽음"]);
  names.forEach(function (n, i) {
    if (i === 0) return;                                 // 아기(시작)는 빼고 어린이 ~ 죽음
    var tr = document.createElement("tr");
    var a = document.createElement("td");
    var b = document.createElement("td");
    a.textContent = n;
    var t = life.stageTimes[i];
    b.textContent = (t === undefined) ? "—" : self.formatTime(t);
    tr.appendChild(a); tr.appendChild(b);
    times.appendChild(tr);
  });
};
