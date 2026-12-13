function Tile(position, value) {
  this.x                = position.x;
  this.y                = position.y;
  this.value            = value || 2;

  this.previousPosition = null;
  this.mergedFrom       = null; // Tracks tiles that merged together

  // [요람에서 무덤까지] 연출용 표시
  this.isNew            = false;  // 이번에 새로 생긴 타일
  this.blocked          = false;  // 흔들림 연출용 표시 (이전 규칙의 '경험할 수 없는 타일')
  this.transformed      = false;  // 무작위 변형으로 바뀐 타일
}

Tile.prototype.savePosition = function () {
  this.previousPosition = { x: this.x, y: this.y };
};

Tile.prototype.updatePosition = function (position) {
  this.x = position.x;
  this.y = position.y;
};

Tile.prototype.serialize = function () {
  return {
    position: {
      x: this.x,
      y: this.y
    },
    value: this.value
  };
};
