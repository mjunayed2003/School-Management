/**
 * Lightweight, zero-dependency canvas confetti and particle celebration engine.
 * Renders smooth 60fps celebration bursts on language toggle.
 */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
  shape: 'rect' | 'circle';
}

export function triggerLanguageCelebration(originX?: number, originY?: number) {
  if (typeof window === 'undefined') return;

  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.top = '0';
  canvas.style.left = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '99999';
  document.body.appendChild(canvas);

  const context = canvas.getContext('2d');
  if (!context) {
    canvas.remove();
    return;
  }
  const ctx: CanvasRenderingContext2D = context;

  const dpr = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  const startX = originX ?? width / 2;
  const startY = originY ?? 60;

  // Festive warm academic colors (Gold, Emerald, Amber, Coral, Indigo)
  const colors: string[] = [
    '#059669', // Emerald
    '#d97706', // Amber
    '#f59e0b', // Gold
    '#2563eb', // Blue
    '#e11d48', // Rose
    '#8b5cf6', // Purple
    '#10b981', // Mint
  ];

  const particles: Particle[] = [];
  const particleCount = 85;

  for (let i = 0; i < particleCount; i++) {
    // Semi-radial outward burst with downward gravity bias
    const angle = Math.random() * Math.PI * 1.6 + 0.2 * Math.PI;
    const speed = Math.random() * 9 + 4;
    const chosenColor = colors[Math.floor(Math.random() * colors.length)] ?? '#f59e0b';

    particles.push({
      x: startX + (Math.random() * 20 - 10),
      y: startY + (Math.random() * 10 - 5),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: Math.random() * 8 + 4,
      color: chosenColor,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.25,
      opacity: 1,
      shape: Math.random() > 0.4 ? 'rect' : 'circle',
    });
  }

  const gravity = 0.28;
  const friction = 0.98;
  const startTime = performance.now();

  function animate(now: number) {
    const elapsed = now - startTime;
    ctx.clearRect(0, 0, width, height);

    let activeCount = 0;

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= friction;
      p.vy += gravity;
      p.rotation += p.rotationSpeed;

      // Start fading after 600ms
      if (elapsed > 600) {
        p.opacity -= 0.022;
      }

      if (p.opacity > 0 && p.y < height + 50) {
        activeCount++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    if (activeCount > 0 && elapsed < 2800) {
      requestAnimationFrame(animate);
    } else {
      canvas.remove();
    }
  }

  requestAnimationFrame(animate);
}
