// ============================================================
// 요람에서 무덤까지 — 설정 파일
// 테스트 후 조정할 수치는 모두 여기에 모은다.
// ============================================================
var LIFE_CONFIG = {
  boardSize: 4,
  player: null,                       // '나'는 판 밖(대시보드)에 있다. 판 안에 두려면 { x, y }
  startTiles: 2,                      // 시작할 때 놓이는 이벤트 수
  spawn: [ { value: 2, chance: 0.9 }, { value: 4, chance: 0.1 } ],
  maxValue: 8192,                     // 이벤트 숫자의 최댓값(관). 실제 합치기·변형 상한은 stages[].maxEdible

  // 이벤트 타일 대응표 (숫자 → 이름, 오브젝트, 에셋 파일)
  events: {
    2:    { name: "요람",   object: "모빌",              asset: "assets/events/0002.png", color: "#f3e9d2" },
    4:    { name: "등원",   object: "노란 어린이집 가방", asset: "assets/events/0004.png", color: "#f6d860" },
    8:    { name: "등교",   object: "책가방",            asset: "assets/events/0008.png", color: "#f2b179" },
    16:   { name: "학원",   object: "문제집 더미",       asset: "assets/events/0016.png", color: "#e8a0a0" },
    32:   { name: "수능",   object: "수험표",            asset: "assets/events/0032.png", color: "#c9a0dc" },
    64:   { name: "입학",   object: "과잠",              asset: "assets/events/0064.png", color: "#8fb8de" },
    128:  { name: "연애",   object: "커플링",            asset: "assets/events/0128.png", color: "#f48fb1" },
    256:  { name: "취준",   object: "이력서",            asset: "assets/events/0256.png", color: "#a5a5a5" },
    512:  { name: "출근",   object: "사원증",            asset: "assets/events/0512.png", color: "#6d8fb3" },
    1024: { name: "가정",   object: "가족사진",          asset: "assets/events/1024.png", color: "#e0b25a" },
    2048: { name: "은퇴",   object: "감사패",            asset: "assets/events/2048.png", color: "#b08d57" },
    4096: { name: "휴식",   object: "흔들의자",          asset: "assets/events/4096.png", color: "#8a9a7b" },
    8192: { name: "죽음",   object: "관",                asset: "assets/events/8192.png", color: "#4a4040" }
  },

  // '나'의 성장 단계
  //  threshold : 이 단계에 들어서는 누적치
  //  maxEdible : 이 단계의 상한. R키로 경험할 수 있는 사건이자, 판에서 합쳐 만들 수 있는 가장 큰 사건
  //  bonus     : 이 단계에 도달했을 때 받는 점수
  stages: [
    { name: "아기",   threshold: 0,    maxEdible: 8,    bonus: 0,    asset: "assets/player/baby.png"  },
    { name: "어린이", threshold: 128,  maxEdible: 32,   bonus: 500,  asset: "assets/player/child.png" },
    { name: "청소년", threshold: 512,  maxEdible: 128,  bonus: 1000, asset: "assets/player/teen.png"  },
    { name: "청년",   threshold: 1536, maxEdible: 512,  bonus: 2000, asset: "assets/player/young.png" },
    { name: "어른",   threshold: 3072, maxEdible: 2048, bonus: 4000, asset: "assets/player/adult.png" },
    { name: "노인",   threshold: 5120, maxEdible: 4096, bonus: 8000, asset: "assets/player/elder.png" }
  ],
  deathThreshold: 8192,               // 이 누적치에 닿으면 성공 엔딩

  // 무작위 변형
  transform: {
    intervalMs: 5000,                 // 주기
    ratio: 0.25,                      // 판 위 이벤트 중 변하는 비율 (반올림)
    minCount: 1,                      // 최소 개수
    upChance: 0.5,                    // 위로 바뀔 확률 (나머지는 아래로)
    upSteps: 1,                       // 위로 바뀔 때 몇 칸
    downSteps: 1                      // 아래로 바뀔 때 몇 칸
  },

  // 인생의 큰 위기: 해당 단계의 성장 막대가 절반쯤 찼을 때, 예고 후 판 위 모든 이벤트의 위치가 뒤섞인다.
  crisisWarningMs: 3000,              // 예고부터 발동까지
  crises: [
    { stage: 3, name: "취업난"    },    // 청년
    { stage: 4, name: "구조 조정" },    // 어른
    { stage: 5, name: "건강 악화" }     // 노인
  ],
  crisisAt: 0.5,                      // 그 단계 성장 막대의 몇 % 지점에서 발동할지
  crisisCount: 2,                     // 한 판에 일어나는 위기 수 (위 목록 중 무작위로 고름)

  // 이스터에그 (제품설명서 3.7)
  firstLove:   { stage: 5, value: 128, text: "첫사랑을 끝내 간직했다" }, // 노인이 되는 순간 판에 연애가 남아 있으면
  classicName: "2048",                // 이 이름으로 시작하면 원작 모드 (그림 대신 숫자)
  idleMs:      30000,                 // 이 시간 동안 입력이 없으면 '나'가 존다 (일시정지 중은 세지 않음)
  zzzAsset:    "assets/ui/zzz.png",

  // 점수
  score: {
    mergeMultiplier: 1,               // 합치기: 만들어진 숫자 x 1
    feedMultiplier: 2                 // 경험: 경험한 숫자 x 2
                                      // 성장: stages[].bonus
  },

  // 엔딩 문구
  ending: {
    title: "{name}의 인생 종료",
    success: "수많은 변수를 이겨내고 성공적으로 인생을 살았다.",
    fail: "수많은 변수를 이기지 못했다."
  }
};

if (typeof module !== "undefined") module.exports = LIFE_CONFIG;
