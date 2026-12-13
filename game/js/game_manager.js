// ============================================================
// 원작: gabrielecirulli/2048 game_manager.js (MIT)
// [요람에서 무덤까지] 표시가 붙은 부분이 모드에서 바꾸거나 더한 부분이다.
// ============================================================
function GameManager(size, InputManager, Actuator, StorageManager) {
  this.config         = LIFE_CONFIG;               // [요람에서 무덤까지]
  this.size           = size; // Size of the grid
  this.inputManager   = new InputManager;
  this.storageManager = new StorageManager;
  this.actuator       = new Actuator;

  this.startTiles     = this.config.startTiles;

  this.inputManager.on("move", this.move.bind(this));
  this.inputManager.on("restart", this.restart.bind(this));
  // [요람에서 무덤까지] R키: 지금 경험할 수 있는 상한 사건을 판에서 전부 경험한다.
  this.inputManager.on("eat", this.eatCap.bind(this));
  // [요람에서 무덤까지] 일시정지
  this.inputManager.on("pause", this.togglePause.bind(this));
  this.inputManager.on("resume", this.resume.bind(this));
  this.inputManager.on("retry", this.retry.bind(this));
  // [요람에서 무덤까지] 원작의 '계속하기(keepPlaying)'는 2048 승리 화면과 함께 없앴다.

  // [요람에서 무덤까지] 이름을 입력해야 게임이 시작된다.
  this.playerName = "";
  this.started    = false;
  if (this.actuator.bindStart) this.actuator.bindStart(this.begin.bind(this));

  this.setup();
}

// [요람에서 무덤까지] 이름 입력 후 시작
GameManager.prototype.begin = function (name) {
  this.playerName = (name || "").trim();
  this.setup();
  this.started = true;
  // [요람에서 무덤까지] 이스터에그 원작 모드: 이름이 2048이면 그림 대신 숫자
  this.classic = this.playerName === this.config.classicName;
  this.startIdle();
  this.actuate();
};

// ---------------- [요람에서 무덤까지] 이스터에그 멍때리기 ----------------
// 게임 중 입력(밀기·경험·ESC)이 idleMs 동안 없으면 '나'가 존다. 일시정지 시간은 세지 않는다.
GameManager.prototype.startIdle = function () {
  var self = this;
  this.lastInputAt = this.now();
  this.dozing = false;
  if (this.idleTimer) clearInterval(this.idleTimer);
  this.idleTimer = null;
  if (typeof setInterval !== "undefined") {
    this.idleTimer = setInterval(function () { self.checkIdle(); }, 500);
  }
};

GameManager.prototype.checkIdle = function () {
  if (!this.started || this.over || this.paused || this.dozing) return;
  if (this.now() - this.lastInputAt >= this.config.idleMs) {
    this.dozing = true;
    if (this.actuator.setDozing) this.actuator.setDozing(true);
  }
};

GameManager.prototype.noteInput = function () {
  this.lastInputAt = this.now();
  if (this.dozing) {
    this.dozing = false;
    if (this.actuator.setDozing) this.actuator.setDozing(false);
  }
};

// Restart the game
GameManager.prototype.restart = function () {
  // [요람에서 무덤까지] 다시 하기: 타이머를 멈추고 이름 입력 화면으로 돌아간다.
  this.stopTimer();
  this.started = false;
  this.setup();
  if (this.actuator.showStart) this.actuator.showStart(this.playerName);
};

// [요람에서 무덤까지] 일시정지: 시간(변형·위기·기록)이 멈추고 입력을 받지 않는다.
GameManager.prototype.togglePause = function () {
  if (!this.started || this.over) return;
  this.noteInput();
  if (this.paused) this.resume(); else this.pause();
};

GameManager.prototype.pause = function () {
  if (this.paused) return;
  this.paused     = true;
  this.pausedAt   = this.now();
  this.wasRunning = !!this.timer;
  if (this.timer) { clearInterval(this.timer); this.timer = null; }
  if (this.actuator.showPause) this.actuator.showPause(true);
};

GameManager.prototype.resume = function () {
  if (!this.paused) return;
  var self = this;
  var dt = this.now() - this.pausedAt;
  if (this.startTime !== null) this.startTime += dt;
  if (this.nextTransformAt !== null) this.nextTransformAt += dt;
  if (this.pendingCrisis) this.pendingCrisis.at += dt;
  this.lastInputAt = this.now();                        // 멍때리기 시간은 다시 0부터
  this.paused = false;
  if (this.wasRunning && typeof setInterval !== "undefined") {
    this.timer = setInterval(function () { self.tick(); }, 100);
  }
  if (this.actuator.showPause) this.actuator.showPause(false);
};

// 같은 이름으로 처음부터
GameManager.prototype.retry = function () {
  this.begin(this.playerName);
};

GameManager.prototype.isGameTerminated = function () {
  return this.over;
};

// Set up the game
GameManager.prototype.setup = function () {
  // [요람에서 무덤까지] 새로고침 시 판 복원은 하지 않는다. (타이머·시간 기록과 충돌)
  this.stopTimer();
  this.paused      = false;
  if (this.actuator.showPause) this.actuator.showPause(false);
  this.grid        = new Grid(this.size);
  // [요람에서 무덤까지] '나'는 판 밖(대시보드)에 있다. 판 안에 두려면 config.player에 위치를 준다.
  if (this.config.player) this.grid.placePlayer(this.config.player);
  this.score       = 0;
  this.over        = false;
  this.result      = null;      // "success" | "fail"

  // [요람에서 무덤까지] '나'의 상태
  this.growth      = 0;         // 누적치
  this.stageIndex  = 0;         // 현재 단계 (stages 배열 번호)
  this.stageTimes  = [0];       // 각 단계에 도달한 시각 (첫 입력 기준 ms)
  this.fedLog      = {};        // 경험한 이벤트 기록 { 숫자: 횟수 }
  this.fedHistory  = [];        // 경험한 순서대로
  this.moves       = 0;
  this.startTime   = null;      // 첫 입력 시각
  this.nextTransformAt = null;
  this.lastEvent   = null;      // 연출용: 이번 턴에 일어난 일
  this.crisisDone  = {};        // 이미 겪은 위기 (단계 번호)
  this.pendingCrisis = null;    // 예고된 위기 { crisis, at }
  this.crisisLog   = [];        // 겪은 위기 이름
  this.activeCrises = this.pickCrises(); // 이번 판에 일어날 위기 (무작위)
  this.firstLove   = false;     // [요람에서 무덤까지] 이스터에그 첫사랑을 간직했는지
  this.classic     = false;     // [요람에서 무덤까지] 이스터에그 원작 모드
  this.dozing      = false;     // [요람에서 무덤까지] 이스터에그 멍때리기 중
  if (this.idleTimer) { clearInterval(this.idleTimer); this.idleTimer = null; }

  // Add the initial tiles
  this.addStartTiles();

  // Update the actuator
  this.actuate();
};

// Set up the initial tiles to start the game with
GameManager.prototype.addStartTiles = function () {
  for (var i = 0; i < this.startTiles; i++) {
    this.addRandomTile();
  }
};

// Adds a tile in a random position
GameManager.prototype.addRandomTile = function () {
  if (this.grid.cellsAvailable()) {
    // [요람에서 무덤까지] 요람(2) 90%, 등원(4) 10% — 원작과 같은 확률, 설정 파일에서 읽음
    var r = Math.random(), acc = 0, value = this.config.spawn[0].value;
    for (var i = 0; i < this.config.spawn.length; i++) {
      acc += this.config.spawn[i].chance;
      if (r < acc) { value = this.config.spawn[i].value; break; }
    }
    var tile = new Tile(this.grid.randomAvailableCell(), value);
    tile.isNew = true;

    this.grid.insertTile(tile);
  }
};

// Sends the updated grid to the actuator
GameManager.prototype.actuate = function () {
  if (this.storageManager.getBestScore() < this.score) {
    this.storageManager.setBestScore(this.score);
  }

  this.actuator.actuate(this.grid, {
    score:      this.score,
    over:       this.over,
    bestScore:  this.storageManager.getBestScore(),
    terminated: this.isGameTerminated(),
    // [요람에서 무덤까지]
    started:    this.started,
    life:       this.lifeState()
  });

  this.lastEvent = null;
};

// [요람에서 무덤까지] 화면에 넘길 '나'의 상태
GameManager.prototype.lifeState = function () {
  var stages = this.config.stages;
  var stage  = stages[this.stageIndex];
  var next   = this.stageIndex + 1 < stages.length ?
               stages[this.stageIndex + 1].threshold : this.config.deathThreshold;
  var nextName = this.stageIndex + 1 < stages.length ?
               stages[this.stageIndex + 1].name : "죽음";
  return {
    name:        this.playerName,
    stageIndex:  this.stageIndex,
    stage:       stage,
    growth:      this.growth,
    from:        stage.threshold,
    to:          next,
    nextName:    nextName,
    cap:         this.cap(),
    fedLog:      this.fedLog,
    stageTimes:  this.stageTimes,
    result:      this.result,
    elapsed:     this.elapsed(),
    nextTransformIn: this.nextTransformAt === null ? null :
                     Math.max(0, this.nextTransformAt - this.now()),
    pendingCrisis: this.pendingCrisis ? { name: this.pendingCrisis.crisis.name,
                     inMs: Math.max(0, this.pendingCrisis.at - this.now()) } : null,
    crisisLog:   this.crisisLog,
    firstLove:   this.firstLove,
    classic:     this.classic,
    dozing:      this.dozing,
    lastEvent:   this.lastEvent
  };
};

// Save all tile positions and remove merger info
GameManager.prototype.prepareTiles = function () {
  this.grid.eachTile(function (x, y, tile) {
    tile.mergedFrom  = null;
    tile.isNew       = false;
    tile.blocked     = false;
    tile.transformed = false;
    tile.savePosition();
  });
};

// Move a tile and its representation
GameManager.prototype.moveTile = function (tile, cell) {
  this.grid.cells[tile.x][tile.y] = null;
  this.grid.cells[cell.x][cell.y] = tile;
  tile.updatePosition(cell);
};

// Move tiles on the grid in the specified direction
GameManager.prototype.move = function (direction) {
  // 0: up, 1: right, 2: down, 3: left
  var self = this;

  if (!this.started || this.paused) return; // [요람에서 무덤까지] 이름 입력 전·일시정지 중
  if (this.isGameTerminated()) return; // Don't do anything if the game's over
  this.noteInput();                       // [요람에서 무덤까지] 이스터에그 멍때리기에서 깨어남

  var cell, tile;

  var vector     = this.getVector(direction);
  var traversals = this.buildTraversals(vector);
  var moved      = false;

  // Save the current tile positions and remove merger information
  this.prepareTiles();
  this.lastEvent = { merged: [], fed: null, blocked: null, grew: [] };

  // Traverse the grid in the right direction and move tiles
  traversals.x.forEach(function (x) {
    traversals.y.forEach(function (y) {
      cell = { x: x, y: y };
      tile = self.grid.cellContent(cell);

      if (tile && !tile.isPlayer) {
        var positions = self.findFarthestPosition(cell, vector);
        var next      = self.grid.cellContent(positions.next);

        // Only one merger per row traversal?
        // [요람에서 무덤까지] 지금 단계의 상한 사건끼리는 더 합쳐지지 않는다. (상한보다 큰 사건은 만들 수 없음)
        if (next && !next.isPlayer && next.value === tile.value && !next.mergedFrom &&
            tile.value < self.cap()) {
          var merged = new Tile(positions.next, tile.value * 2);
          merged.mergedFrom = [tile, next];

          self.grid.insertTile(merged);
          self.grid.removeTile(tile);

          // Converge the two tiles' positions
          tile.updatePosition(positions.next);

          // Update the score
          self.score += merged.value * self.config.score.mergeMultiplier;
          self.lastEvent.merged.push(merged.value);

          // [요람에서 무덤까지] 원작의 2048 승리 판정은 없앴다.
        } else {
          self.moveTile(tile, positions.farthest);
        }

        if (!self.positionsEqual(cell, tile)) {
          moved = true; // The tile moved from its original cell!
        }
      }
    });
  });


  if (moved) {
    // [요람에서 무덤까지] 첫 입력(실제로 움직인 밀기)부터 5초 타이머가 돈다.
    if (this.startTime === null) this.startTimer();
    this.moves++;
    if (!this.over) {
      this.addRandomTile();
      if (!this.movesAvailable()) this.finish("fail");
    }
  }

  // 흔들림 연출만 있는 경우에도 화면은 갱신한다.
  if (moved || this.lastEvent.blocked) this.actuate();
};

// [요람에서 무덤까지] 지금 단계의 상한: 경험할 수 있는 사건이자, 판에서 만들 수 있는 가장 큰 사건
GameManager.prototype.cap = function () {
  return this.config.stages[this.stageIndex].maxEdible;
};

GameManager.prototype.capAvailable = function () {
  var cap = this.cap();
  return this.grid.tiles().some(function (t) { return t.value === cap; });
};

// [요람에서 무덤까지] R키: 판 위의 상한 사건을 전부 경험한다. 경험했으면 한 턴으로 친다(새 사건 생성).
GameManager.prototype.eatCap = function () {
  var self = this;
  if (!this.started || this.paused || this.isGameTerminated()) return;
  this.noteInput();

  var cap = this.cap();
  this.prepareTiles();
  this.lastEvent = { merged: [], fed: [], grew: [] };
  var targets = this.grid.tiles().filter(function (t) { return t.value === cap; });

  if (!targets.length) {                                 // 경험할 것이 없음: '나'만 고개를 젓는다 (턴·타이머 X)
    this.lastEvent.hungry = true;
    this.actuate();
    return;
  }

  // 첫 입력(실제로 일어난 경험)부터 5초 타이머가 돈다. 성장 시각 기록보다 먼저 시작해야 한다.
  if (this.startTime === null) this.startTimer();

  targets.forEach(function (tile) {
    if (!self.over) self.eatTile(tile);
  });

  this.moves++;
  if (!this.over) {
    this.addRandomTile();
    if (!this.movesAvailable()) this.finish("fail");
  }
  this.actuate();
};

// [요람에서 무덤까지] 사건 하나를 경험하는 처리
GameManager.prototype.eatTile = function (tile) {
  this.grid.removeTile(tile);
  this.lastEvent.fed.push(tile);

  this.growth += tile.value;
  this.score  += tile.value * this.config.score.feedMultiplier;
  this.fedLog[tile.value] = (this.fedLog[tile.value] || 0) + 1;
  this.fedHistory.push(tile.value);

  this.grow();
  if (!this.over) this.checkCrisis();
};

// [요람에서 무덤까지] 누적치에 따라 성장 (한 번에 여러 단계도 가능)
GameManager.prototype.grow = function () {
  var stages = this.config.stages;
  while (this.stageIndex + 1 < stages.length &&
         this.growth >= stages[this.stageIndex + 1].threshold) {
    this.stageIndex++;
    this.score += stages[this.stageIndex].bonus;
    this.stageTimes[this.stageIndex] = this.elapsed();
    this.lastEvent.grew.push(stages[this.stageIndex].name);
    // [요람에서 무덤까지] 이스터에그 첫사랑: 노인이 되는 순간 판 위에 연애가 남아 있음
    var fl = this.config.firstLove;
    if (fl && this.stageIndex === fl.stage &&
        this.grid.tiles().some(function (t) { return t.value === fl.value; })) {
      this.firstLove = true;
    }
  }
  if (this.growth >= this.config.deathThreshold) {
    this.stageTimes[stages.length] = this.elapsed();     // 죽음에 도달한 시각
    this.finish("success");
  }
};

// ---------------- [요람에서 무덤까지] 인생의 큰 위기 ----------------

// 위기 목록 중 crisisCount개를 무작위로 고른다.
GameManager.prototype.pickCrises = function () {
  var list = this.config.crises.slice();
  for (var i = list.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = list[i]; list[i] = list[j]; list[j] = tmp;
  }
  var n = Math.min(list.length, this.config.crisisCount === undefined ? list.length : this.config.crisisCount);
  return list.slice(0, n);
};

// 지금 단계의 위기가 있고, 성장 막대가 crisisAt 지점을 넘었으면 위기를 예고한다.
GameManager.prototype.checkCrisis = function () {
  if (this.pendingCrisis) return;
  var i = this.stageIndex, crisis = null;
  this.activeCrises.forEach(function (c) { if (c.stage === i) crisis = c; });
  if (!crisis || this.crisisDone[i]) return;

  var stages = this.config.stages;
  var lo = stages[i].threshold;
  var hi = i + 1 < stages.length ? stages[i + 1].threshold : this.config.deathThreshold;
  if (this.growth < lo + (hi - lo) * this.config.crisisAt) return;

  this.crisisDone[i] = true;
  if (this.config.crisisWarningMs > 0 && this.timer) {
    this.pendingCrisis = { crisis: crisis, at: this.now() + this.config.crisisWarningMs };
    if (this.lastEvent) this.lastEvent.crisisWarning = crisis.name;
  } else {
    this.runCrisis(crisis);
  }
};

// 판 위 모든 이벤트를 빈칸 포함 무작위 위치로 다시 놓는다. (숫자는 그대로)
GameManager.prototype.runCrisis = function (crisis) {
  var self  = this;
  var tiles = this.grid.tiles();
  var cells = [];
  this.grid.eachCell(function (x, y, t) { if (!t || !t.isPlayer) cells.push({ x: x, y: y }); });

  for (var i = cells.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = cells[i]; cells[i] = cells[j]; cells[j] = tmp;
  }

  tiles.forEach(function (tile) { self.grid.removeTile(tile); });
  tiles.forEach(function (tile, k) {
    tile.previousPosition = { x: tile.x, y: tile.y };     // 원래 자리에서 미끄러져 이동
    tile.mergedFrom = null; tile.isNew = false; tile.blocked = false; tile.transformed = false;
    tile.updatePosition(cells[k]);
    self.grid.insertTile(tile);
  });

  this.pendingCrisis = null;
  this.crisisLog.push(crisis.name);
  this.lastEvent = { crisis: crisis.name, merged: [], grew: [] };
  if (!this.movesAvailable()) this.finish("fail");
};

GameManager.prototype.finish = function (result) {
  this.over   = true;
  this.result = result;
  this.stopTimer();
  if (this.idleTimer) { clearInterval(this.idleTimer); this.idleTimer = null; }
  this.endTime = this.now();
};

// ---------------- [요람에서 무덤까지] 무작위 변형 ----------------

GameManager.prototype.now = function () { return Date.now(); };

GameManager.prototype.elapsed = function () {
  if (this.startTime === null) return 0;
  return (this.over && this.endTime ? this.endTime : this.now()) - this.startTime;
};

GameManager.prototype.startTimer = function () {
  var self = this;
  this.startTime = this.now();
  this.nextTransformAt = this.startTime + this.config.transform.intervalMs;
  if (typeof setInterval === "undefined") return;
  this.timer = setInterval(function () { self.tick(); }, 100);
};

GameManager.prototype.stopTimer = function () {
  if (this.timer) clearInterval(this.timer);
  this.timer = null;
  this.nextTransformAt = null;
};

// 0.1초마다: 남은 시간을 갱신하고, 5초가 되면 변형
GameManager.prototype.tick = function () {
  if (this.over || this.nextTransformAt === null) return;
  if (this.pendingCrisis && this.now() >= this.pendingCrisis.at) {
    this.runCrisis(this.pendingCrisis.crisis);
    this.actuate();
  } else if (this.now() >= this.nextTransformAt) {
    this.nextTransformAt += this.config.transform.intervalMs;
    this.transform();
    this.actuate();
  } else if (this.actuator.updateTimer) {
    this.actuator.updateTimer(this.nextTransformAt - this.now(), this.elapsed(),
      this.pendingCrisis ? { name: this.pendingCrisis.crisis.name,
                             inMs: this.pendingCrisis.at - this.now() } : null);
  }
};

// 판 위 이벤트의 25%(반올림, 최소 1개)를 위/아래 한 칸 이웃한 이벤트로 바꾼다.
GameManager.prototype.transform = function () {
  var t     = this.config.transform;
  var tiles = this.grid.tiles();
  if (!tiles.length) return [];

  // 지난 이동의 애니메이션이 다시 재생되지 않도록 표시를 지운다.
  tiles.forEach(function (tile) {
    tile.previousPosition = null;
    tile.mergedFrom = null;
    tile.isNew = false;
    tile.blocked = false;
    tile.transformed = false;
  });

  var count = Math.max(t.minCount, Math.round(tiles.length * t.ratio));
  count = Math.min(count, tiles.length);

  // 무작위로 count개 고르기
  for (var i = tiles.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = tiles[i]; tiles[i] = tiles[j]; tiles[j] = tmp;
  }

  var changed = [];
  for (var k = 0; k < count; k++) {
    var tile = tiles[k];
    var from = tile.value;
    var up;
    if (from <= 2) up = true;                            // 요람은 항상 위로
    else if (from >= this.cap()) up = false;              // 상한 사건은 항상 아래로
    else up = Math.random() < t.upChance;
    // 위로 upSteps칸, 아래로 downSteps칸 (요람 2 ~ 관 8192 범위 안에서)
    var to = up ? from * Math.pow(2, t.upSteps) : from / Math.pow(2, t.downSteps);
    tile.value = Math.max(2, Math.min(this.cap(), to));   // 상한을 넘지 않음
    tile.transformed = true;
    changed.push({ x: tile.x, y: tile.y, from: from, to: tile.value });
  }

  this.lastEvent = { transformed: changed, merged: [], grew: [] };

  if (!this.movesAvailable()) this.finish("fail");
  return changed;
};

// ---------------- 원작 그대로 ----------------

// Get the vector representing the chosen direction
GameManager.prototype.getVector = function (direction) {
  // Vectors representing tile movement
  var map = {
    0: { x: 0,  y: -1 }, // Up
    1: { x: 1,  y: 0 },  // Right
    2: { x: 0,  y: 1 },  // Down
    3: { x: -1, y: 0 }   // Left
  };

  return map[direction];
};

// Build a list of positions to traverse in the right order
GameManager.prototype.buildTraversals = function (vector) {
  var traversals = { x: [], y: [] };

  for (var pos = 0; pos < this.size; pos++) {
    traversals.x.push(pos);
    traversals.y.push(pos);
  }

  // Always traverse from the farthest cell in the chosen direction
  if (vector.x === 1) traversals.x = traversals.x.reverse();
  if (vector.y === 1) traversals.y = traversals.y.reverse();

  return traversals;
};

GameManager.prototype.findFarthestPosition = function (cell, vector) {
  var previous;

  // Progress towards the vector direction until an obstacle is found
  do {
    previous = cell;
    cell     = { x: previous.x + vector.x, y: previous.y + vector.y };
  } while (this.grid.withinBounds(cell) &&
           this.grid.cellAvailable(cell));

  return {
    farthest: previous,
    next: cell // Used to check if a merge is required
  };
};

// [요람에서 무덤까지] 빈칸·합칠 짝 외에 R키로 경험할 상한 사건이 있어도 수가 남은 것이다.
GameManager.prototype.movesAvailable = function () {
  return this.grid.cellsAvailable() || this.tileMatchesAvailable() || this.capAvailable();
};

// Check for available matches between tiles (more expensive check)
GameManager.prototype.tileMatchesAvailable = function () {
  var self = this;

  var tile;

  for (var x = 0; x < this.size; x++) {
    for (var y = 0; y < this.size; y++) {
      tile = this.grid.cellContent({ x: x, y: y });

      if (tile && !tile.isPlayer) {
        for (var direction = 0; direction < 4; direction++) {
          var vector = self.getVector(direction);
          var cell   = { x: x + vector.x, y: y + vector.y };

          var other  = self.grid.cellContent(cell);

          if (other && !other.isPlayer && other.value === tile.value &&
              tile.value < self.cap()) {
            return true; // These two tiles can be merged
          }
        }
      }
    }
  }

  return false;
};

GameManager.prototype.positionsEqual = function (first, second) {
  return first.x === second.x && first.y === second.y;
};

if (typeof module !== "undefined") module.exports = GameManager;
