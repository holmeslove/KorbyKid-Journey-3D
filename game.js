// =====================================================
//  KorbyKid's Journey 3D: first skeleton
//  Three.js draws the world. KorbyKid is a flat picture
//  that always turns to face the camera.
// =====================================================

// ---------- Settings ----------
const GRAVITY = -30;
const RUN_SPEED = 8;
const JUMP_SPEED = 12;
const PLAYER_W = 0.8;   // width and depth of KorbyKid's box, in metres
const PLAYER_H = 1.2;   // height of KorbyKid's box

// ---------- Renderer, scene and camera ----------
const container = document.getElementById("game-container");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#1d2b53");

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);

scene.add(new THREE.AmbientLight("#ffffff", 0.6));
const sun = new THREE.DirectionalLight("#ffffff", 0.9);
sun.position.set(10, 20, 10);
scene.add(sun);

function resize() {
  const width = container.clientWidth;
  const height = container.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);

// ---------- The level: solid blocks the player can stand on or bump into ----------
// Each block is given by its bottom-left-front corner (x, y, z) and its size (w, h, d).
const solids = [];

function addBlock(x, y, z, w, h, d, color) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: color })
  );
  mesh.position.set(x + w / 2, y + h / 2, z + d / 2);
  scene.add(mesh);
  solids.push({ x: x, y: y, z: z, w: w, h: h, d: d, top: y + h });
}

// The ground, with a gap in it, then a few floating platforms to jump between
addBlock(-6, -1, -6, 20, 1, 20, "#5a8f3a");
addBlock(16, -1, -6, 10, 1, 20, "#5a8f3a");
addBlock(3, 1.5, -2, 3, 0.6, 3, "#7e5aa8");
addBlock(8, 3, 1, 3, 0.6, 3, "#7e5aa8");
addBlock(12, 4.8, -3, 3, 0.6, 3, "#7e5aa8");

// ---------- KorbyKid ----------
const player = {
  x: 0, y: 1, z: 0,      // x and z are the centre; y is the feet
  vx: 0, vy: 0, vz: 0,
  onGround: false,
  facingRight: true
};

const playerTexture = new THREE.TextureLoader().load("assets/korbykid.png", (texture) => {
  const aspect = texture.image.width / texture.image.height;
  playerSprite.scale.set(PLAYER_H * aspect, PLAYER_H, 1);
});
const playerMaterial = new THREE.SpriteMaterial({ map: playerTexture });
const playerSprite = new THREE.Sprite(playerMaterial);
scene.add(playerSprite);

// ---------- Keyboard ----------
const keys = { left: false, right: false, forward: false, back: false, jump: false };
const KEY_MAP = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "forward", KeyW: "forward",
  ArrowDown: "back", KeyS: "back",
  Space: "jump"
};

document.addEventListener("keydown", (e) => {
  const action = KEY_MAP[e.code];
  if (action) {
    keys[action] = true;
    e.preventDefault();   // keep the arrows and space from scrolling the page
  }
});
document.addEventListener("keyup", (e) => {
  const action = KEY_MAP[e.code];
  if (action) keys[action] = false;
});

// ---------- Movement and collisions ----------
// Does the player's box overlap a block? Optionally checks just the axes we care about.
function overlapsBlock(p, s, checkX, checkY, checkZ) {
  const px = p.x - PLAYER_W / 2, pz = p.z - PLAYER_W / 2;
  if (checkX && !(px < s.x + s.w && px + PLAYER_W > s.x)) return false;
  if (checkY && !(p.y < s.top && p.y + PLAYER_H > s.y)) return false;
  if (checkZ && !(pz < s.z + s.d && pz + PLAYER_W > s.z)) return false;
  return true;
}

function resolveX() {
  for (const s of solids) {
    if (!overlapsBlock(player, s, true, true, true)) continue;
    if (player.vx > 0) player.x = s.x - PLAYER_W / 2;
    else if (player.vx < 0) player.x = s.x + s.w + PLAYER_W / 2;
  }
}

function resolveZ() {
  for (const s of solids) {
    if (!overlapsBlock(player, s, true, true, true)) continue;
    if (player.vz > 0) player.z = s.z - PLAYER_W / 2;
    else if (player.vz < 0) player.z = s.z + s.d + PLAYER_W / 2;
  }
}

function resolveY(previousY) {
  player.onGround = false;
  for (const s of solids) {
    if (!overlapsBlock(player, s, true, true, true)) continue;
    if (player.vy <= 0 && previousY >= s.top - 0.01) {
      // Landed on top of a block
      player.y = s.top;
      player.vy = 0;
      player.onGround = true;
    } else if (player.vy > 0) {
      // Bumped his head on the underside of a block
      player.y = s.y - PLAYER_H;
      player.vy = 0;
    }
  }
}

function updatePlayer(dt) {
  // Walking: left and right move along x, up and down move along z (into the screen)
  const inputX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const inputZ = (keys.back ? 1 : 0) - (keys.forward ? 1 : 0);
  const length = Math.hypot(inputX, inputZ);
  player.vx = length ? (inputX / length) * RUN_SPEED : 0;
  player.vz = length ? (inputZ / length) * RUN_SPEED : 0;
  if (inputX !== 0) player.facingRight = inputX > 0;

  // Jumping
  if (keys.jump && player.onGround) {
    player.vy = JUMP_SPEED;
  }
  player.vy += GRAVITY * dt;

  // Move one axis at a time, so the player slides along walls
  player.x += player.vx * dt;
  resolveX();

  player.z += player.vz * dt;
  resolveZ();

  const previousY = player.y;
  player.y += player.vy * dt;
  resolveY(previousY);

  // Fall off the bottom of the world: back to the start
  if (player.y < -30) {
    player.x = 0; player.y = 1; player.z = 0;
    player.vx = player.vy = player.vz = 0;
  }
}

// ---------- Camera follows KorbyKid from behind and above ----------
const CAMERA_OFFSET = new THREE.Vector3(0, 4, 9);

function updateCamera() {
  const target = new THREE.Vector3(player.x, player.y + 1, player.z);
  camera.position.copy(target).add(CAMERA_OFFSET);
  camera.lookAt(target);

  // The picture faces the camera and is mirrored when he faces left
  playerSprite.position.set(player.x, player.y + PLAYER_H / 2, player.z);
  playerTexture.repeat.x = player.facingRight ? 1 : -1;
  playerTexture.offset.x = player.facingRight ? 0 : 1;
}

// ---------- Main loop ----------
let lastTime = null;

function frame(now) {
  if (lastTime === null) lastTime = now;
  const dt = Math.min((now - lastTime) / 1000, 0.05);   // ignore very long pauses
  lastTime = now;

  updatePlayer(dt);
  updateCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

resize();
requestAnimationFrame(frame);
