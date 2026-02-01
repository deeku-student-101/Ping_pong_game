// Pong game (player left, AI right)
// Uses canvas sized 900x600 internal, responsive via CSS.

(() => {
  const canvas = document.querySelector("#gameCanvas");
  const ctx = canvas.getContext("2d");

  // Buttons & controls
  const startBtn = document.querySelector("#startBtn");
  const pauseBtn = document.querySelector("#pauseBtn");
  const resetBtn = document.querySelector("#resetBtn");
  const aiRange = document.querySelector("#aiRange");
  const scorePlayerEl = document.querySelector(".score.player");
  const scoreCpuEl = document.querySelector(".score.cpu");

  // Game constants (internal resolution)
  const WIDTH = 900;
  const HEIGHT = 600;

  // Entities
  const paddle = (x) => ({ x, y: HEIGHT/2 - 50, w: 12, h: 100, speed: 6, dy: 0 });
  let left = paddle(30);
  let right = paddle(WIDTH - 30 - 12);

  let ball = {
    x: WIDTH/2,
    y: HEIGHT/2,
    r: 9,
    speed: 6,
    vx: 6,
    vy: 3,
  };

  let scores = { player: 0, cpu: 0 };
  let running = false;
  let paused = false;
  let lastTime = 0;

  // Resize canvas to maintain internal resolution but responsive in CSS
  function resizeCanvas() {
    // canvas internal resolution fixed
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
  }
  resizeCanvas();

  // reset ball centered and random direction (serve by player)
  function resetBall(servingTo = "player") {
    ball.x = WIDTH / 2;
    ball.y = HEIGHT / 2;
    ball.speed = 6;
    const angle = (Math.random() * (Math.PI/4)) - (Math.PI/8); // small angle
    const dir = servingTo === "player" ? -1 : 1;
    ball.vx = dir * ball.speed * Math.cos(angle);
    ball.vy = ball.speed * Math.sin(angle);
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // Basic AI: moves toward ball with reaction factor (0..1)
  function updateAI(aiFactor) {
    const center = right.y + right.h / 2;
    const target = ball.y;
    const dy = (target - center) * 0.02; // small factor
    // AI moves only when ball is on its half or high speed
    if (ball.x > WIDTH * 0.35 || Math.abs(ball.vx) > 8) {
      right.y += clamp(dy, -right.speed * aiFactor * 2, right.speed * aiFactor * 2);
    } else {
      // idle small movement
      right.y += (Math.sin(Date.now()/500) * 0.5);
    }
    right.y = clamp(right.y, 0, HEIGHT - right.h);
  }

  // Collisions
  function collidePaddle(ball, p) {
    // AABB vs circle approximation on X axis
    return (ball.x - ball.r < p.x + p.w && ball.x + ball.r > p.x &&
            ball.y + ball.r > p.y && ball.y - ball.r < p.y + p.h);
  }

  // Update function
  function update(dt) {
    if (!running || paused) return;

    // Move paddles by dy
    left.y += left.dy * left.speed;
    left.y = clamp(left.y, 0, HEIGHT - left.h);

    // Move ball
    ball.x += ball.vx;
    ball.y += ball.vy;

    // Top/bottom bounce
    if (ball.y - ball.r <= 0) {
      ball.y = ball.r;
      ball.vy *= -1;
    } else if (ball.y + ball.r >= HEIGHT) {
      ball.y = HEIGHT - ball.r;
      ball.vy *= -1;
    }

    // Paddles collision
    if (collidePaddle(ball, left)) {
      // push out
      ball.x = left.x + left.w + ball.r;
      // reflect and add spin depending on paddle movement
      const relativeY = (ball.y - (left.y + left.h/2)) / (left.h/2); // -1..1
      const bounceAngle = relativeY * (Math.PI/4);
      const speed = Math.min(12, Math.hypot(ball.vx, ball.vy) + 0.5);
      ball.vx = speed * Math.cos(bounceAngle);
      ball.vy = speed * Math.sin(bounceAngle);
      // ensure it goes right
      if (ball.vx < 3) ball.vx = 3;
    }

    if (collidePaddle(ball, right)) {
      ball.x = right.x - ball.r;
      const relativeY = (ball.y - (right.y + right.h/2)) / (right.h/2);
      const bounceAngle = relativeY * (Math.PI/4);
      const speed = Math.min(12, Math.hypot(ball.vx, ball.vy) + 0.5);
      ball.vx = -speed * Math.cos(bounceAngle);
      ball.vy = speed * Math.sin(bounceAngle);
      if (ball.vx > -3) ball.vx = -3;
    }

    // Check score
    if (ball.x < -30) {
      // CPU scores
      scores.cpu += 1;
      scoreCpuEl.textContent = scores.cpu;
      resetBall("cpu");
      running = false; // pause until serve
    } else if (ball.x > WIDTH + 30) {
      // player scores
      scores.player += 1;
      scorePlayerEl.textContent = scores.player;
      resetBall("player");
      running = false;
    }

    // AI update with difficulty from range input
    const aiFactor = parseFloat(aiRange.value);
    updateAI(aiFactor);
  }

  // Render
  function render() {
    // clear
    ctx.fillStyle = "#041027";
    ctx.fillRect(0,0,WIDTH,HEIGHT);

    // center dashed line
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 2;
    ctx.setLineDash([12,12]);
    ctx.beginPath();
    ctx.moveTo(WIDTH/2, 0);
    ctx.lineTo(WIDTH/2, HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    // draw paddles
    ctx.fillStyle = "#89f2d8";
    ctx.fillRect(left.x, left.y, left.w, left.h);
    ctx.fillRect(right.x, right.y, right.w, right.h);

    // ball
    ctx.beginPath();
    ctx.fillStyle = "#fff";
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI*2);
    ctx.fill();

    // small score text on canvas (optional)
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.font = "18px Inter, Arial";
    ctx.textAlign = "center";
    ctx.fillText(`Player ${scores.player} — CPU ${scores.cpu}`, WIDTH/2, 24);
  }

  // Main loop
  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = timestamp - lastTime;
    lastTime = timestamp;

    update(dt);
    render();

    requestAnimationFrame(loop);
  }

  // Controls: keyboard
  window.addEventListener("keydown", e => {
    if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
      left.dy = -1;
    } else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") {
      left.dy = 1;
    } else if (e.key === " " ) {
      // space to toggle start/pause
      toggleStart();
    }
  });
  window.addEventListener("keyup", e => {
    if (["w","W","s","S","ArrowUp","ArrowDown"].includes(e.key)) {
      left.dy = 0;
    }
  });

  // Mouse/touch support: drag on left half to move left paddle; right half to move right if you want two-player
  let activeTouch = null;
  function handlePointerDown(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);

    if (x < WIDTH/2) {
      // move left paddle center to y
      left.y = clamp(y - left.h/2, 0, HEIGHT - left.h);
    } else {
      // move right paddle (if two-player); we'll allow serve when clicking near ball
      right.y = clamp(y - right.h/2, 0, HEIGHT - right.h);
    }

    // If click on ball area, serve if not running
    if (!running && Math.hypot(x - ball.x, y - ball.y) < 40) {
      running = true;
    }

    activeTouch = { x, y };
  }

  function handlePointerMove(e) {
    if (!activeTouch) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);

    if (x < WIDTH/2) {
      left.y = clamp(y - left.h/2, 0, HEIGHT - left.h);
    } else {
      right.y = clamp(y - right.h/2, 0, HEIGHT - right.h);
    }
  }

  function handlePointerUp() {
    activeTouch = null;
  }

  canvas.addEventListener("mousedown", handlePointerDown);
  canvas.addEventListener("mousemove", handlePointerMove);
  window.addEventListener("mouseup", handlePointerUp);
  // touch events
  canvas.addEventListener("touchstart", handlePointerDown);
  canvas.addEventListener("touchmove", handlePointerMove, {passive:false});
  window.addEventListener("touchend", handlePointerUp);

  // Buttons
  startBtn.addEventListener("click", () => {
    running = true;
    paused = false;
  });
  pauseBtn.addEventListener("click", () => {
    paused = !paused;
    pauseBtn.textContent = paused ? "Resume" : "Pause";
  });

  resetBtn.addEventListener("click", () => {
    scores.player = 0; scores.cpu = 0;
    scorePlayerEl.textContent = 0;
    scoreCpuEl.textContent = 0;
    resetBall("player");
    running = false;
    paused = false;
  });

  function toggleStart(){
    running = !running;
    if (running) paused = false;
  }

  // initial serve direction
  resetBall("player");

  // start animation
  requestAnimationFrame(loop);

  // Expose some helpers for debugging (optional)
  window._pong = {
    resetBall, left, right, ball, scores
  };
})();
