// Wait till the browser is ready to render the game (avoids glitches)
window.requestAnimationFrame(function () {
  // [요람에서 무덤까지] 판 크기는 life_config.js에서 읽음
  window.lifeGame = new GameManager(LIFE_CONFIG.boardSize, KeyboardInputManager, HTMLActuator, LocalStorageManager);
});
