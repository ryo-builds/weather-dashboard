import type { CityVisualAsset } from '../services/cityImageService';
import type { WeatherMood } from '../types/weather';

interface RainStreak {
  x: number;
  y: number;
  length: number;
  speed: number;
  alpha: number;
}

interface SnowFlake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  phase: number;
  alpha: number;
}

interface LightCloud {
  x: number;
  yRatio: number;
  width: number;
  height: number;
  speed: number;
  alpha: number;
}

/**
 * Clean, light, fast-transitioning City & Sky Backdrop Stage.
 * Renders inside the upper architectural hero window:
 * - Displays sharp, full-clarity verified city photography when available (with attribution).
 * - Falls back to a clean, light, weather-responsive sky environment with subtle environmental details.
 */
export class AtmosphereStage {
  public readonly element: HTMLElement;
  private readonly skyBaseEl: HTMLElement;
  private readonly photoImgEl: HTMLImageElement;
  private readonly canvasEl: HTMLCanvasElement;
  private readonly attributionLinkEl: HTMLAnchorElement;

  private mood: WeatherMood = 'clear-day';
  private rafId: number | null = null;
  private lastTs = 0;
  private width = 640;
  private height = 240;
  private reducedMotion = false;
  private currentPhotoUrl = '';

  private readonly rainPool: RainStreak[] = [];
  private readonly snowPool: SnowFlake[] = [];
  private readonly cloudPool: LightCloud[] = [];
  private readonly mediaQuery: MediaQueryList | null;

  public constructor() {
    this.element = document.createElement('div');
    this.element.className = 'city-sky-stage';

    this.skyBaseEl = document.createElement('div');
    this.skyBaseEl.className = 'city-sky-stage__sky';
    this.skyBaseEl.setAttribute('aria-hidden', 'true');

    this.photoImgEl = document.createElement('img');
    this.photoImgEl.className = 'city-sky-stage__photo';
    this.photoImgEl.alt = '';
    this.photoImgEl.decoding = 'async';

    this.canvasEl = document.createElement('canvas');
    this.canvasEl.className = 'city-sky-stage__canvas';
    this.canvasEl.setAttribute('aria-hidden', 'true');

    const scrimEl = document.createElement('div');
    scrimEl.className = 'city-sky-stage__scrim';
    scrimEl.setAttribute('aria-hidden', 'true');

    this.attributionLinkEl = document.createElement('a');
    this.attributionLinkEl.className = 'city-photo-attribution';
    this.attributionLinkEl.target = '_blank';
    this.attributionLinkEl.rel = 'noopener noreferrer';
    this.attributionLinkEl.hidden = true;

    this.element.append(
      this.skyBaseEl,
      this.photoImgEl,
      this.canvasEl,
      scrimEl,
      this.attributionLinkEl,
    );

    this.mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    this.reducedMotion = this.mediaQuery?.matches ?? false;

    this.seedPools();

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.handleResize, { passive: true });
      document.addEventListener('visibilitychange', this.handleVisibility);
      this.mediaQuery?.addEventListener('change', this.handleMotionChange);
      requestAnimationFrame(() => {
        this.handleResize();
        this.startLoop();
      });
    }
  }

  public setMood(nextMood: WeatherMood): void {
    this.mood = nextMood;
    document.documentElement.dataset.atmosphere = nextMood;
    this.element.dataset.mood = nextMood;
    if (this.reducedMotion) {
      this.drawFrame(0, 0);
    }
  }

  public setCityAsset(asset: CityVisualAsset | null): void {
    const nextUrl = asset?.imageUrl ?? '';
    if (nextUrl === this.currentPhotoUrl) {
      if (asset) {
        this.attributionLinkEl.textContent = `Photo · ${asset.attributionLabel}`;
        this.attributionLinkEl.href = asset.attributionUrl;
        this.attributionLinkEl.hidden = false;
      }
      return;
    }

    this.currentPhotoUrl = nextUrl;

    if (!asset || !nextUrl) {
      this.photoImgEl.classList.remove('is-loaded');
      this.attributionLinkEl.hidden = true;
      return;
    }

    this.photoImgEl.classList.remove('is-loaded');
    this.attributionLinkEl.hidden = true;

    const preloader = new Image();
    preloader.onload = () => {
      if (this.currentPhotoUrl !== nextUrl) {
        return;
      }
      this.photoImgEl.src = nextUrl;
      this.photoImgEl.alt = asset.description ?? asset.attributionLabel;
      this.attributionLinkEl.textContent = `Photo · ${asset.attributionLabel}`;
      this.attributionLinkEl.href = asset.attributionUrl;
      this.attributionLinkEl.hidden = false;
      requestAnimationFrame(() => {
        this.photoImgEl.classList.add('is-loaded');
      });
    };
    preloader.onerror = () => {
      if (this.currentPhotoUrl === nextUrl) {
        this.photoImgEl.classList.remove('is-loaded');
        this.attributionLinkEl.hidden = true;
      }
    };
    preloader.src = nextUrl;
  }

  public destroy(): void {
    this.stopLoop();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.handleResize);
      document.removeEventListener('visibilitychange', this.handleVisibility);
      this.mediaQuery?.removeEventListener('change', this.handleMotionChange);
    }
  }

  private seedPools(): void {
    for (let i = 0; i < 65; i += 1) {
      const depth = (i % 4) / 3;
      this.rainPool.push({
        x: ((i * 97) % 1000) / 1000,
        y: ((i * 53) % 1000) / 1000,
        length: 10 + depth * 12,
        speed: 380 + depth * 280,
        alpha: 0.18 + depth * 0.22,
      });
    }

    for (let i = 0; i < 45; i += 1) {
      const depth = (i % 3) / 2;
      this.snowPool.push({
        x: ((i * 79) % 1000) / 1000,
        y: ((i * 61) % 1000) / 1000,
        radius: 1.5 + depth * 2,
        speedY: 22 + depth * 26,
        phase: i * 0.9,
        alpha: 0.45 + depth * 0.35,
      });
    }

    for (let i = 0; i < 5; i += 1) {
      this.cloudPool.push({
        x: (i / 5) * 900,
        yRatio: 0.18 + (i % 3) * 0.2,
        width: 190 + (i % 3) * 90,
        height: 55 + (i % 2) * 24,
        speed: 7 + (i % 3) * 4,
        alpha: 0.36 + (i % 2) * 0.14,
      });
    }
  }

  private get2dContext(): CanvasRenderingContext2D | null {
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent ?? '')) {
      return null;
    }
    try {
      return this.canvasEl.getContext('2d');
    } catch {
      return null;
    }
  }

  private readonly handleResize = (): void => {
    const rect = this.element.getBoundingClientRect();
    this.width = Math.max(300, rect.width || 800);
    this.height = Math.max(180, rect.height || 240);
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    this.canvasEl.width = Math.floor(this.width * dpr);
    this.canvasEl.height = Math.floor(this.height * dpr);

    const ctx = this.get2dContext();
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (this.reducedMotion) {
      this.drawFrame(0, 0);
    }
  };

  private readonly handleVisibility = (): void => {
    if (document.hidden) {
      this.stopLoop();
    } else if (!this.reducedMotion) {
      this.lastTs = 0;
      this.startLoop();
    }
  };

  private readonly handleMotionChange = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
    if (this.reducedMotion) {
      this.stopLoop();
      this.drawFrame(0, 0);
    } else {
      this.lastTs = 0;
      this.startLoop();
    }
  };

  private startLoop(): void {
    if (this.reducedMotion || this.rafId !== null || typeof requestAnimationFrame !== 'function') {
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readonly tick = (ts: number): void => {
    this.rafId = null;
    const dtMs = this.lastTs > 0 ? Math.min(50, ts - this.lastTs) : 16.67;
    this.lastTs = ts;

    this.drawFrame(ts * 0.001, dtMs * 0.001);

    if (!this.reducedMotion && !document.hidden) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  private drawFrame(elapsedSec: number, dtSec: number): void {
    const ctx = this.get2dContext();
    if (!ctx) {
      return;
    }

    ctx.clearRect(0, 0, this.width, this.height);
    const hasPhoto = this.photoImgEl.classList.contains('is-loaded');

    switch (this.mood) {
      case 'clear-day':
        if (!hasPhoto) {
          this.drawDaySunbeam(ctx);
          this.drawSoftClouds(ctx, dtSec, 2, 0.55);
        }
        break;

      case 'clear-night':
        if (!hasPhoto) {
          this.drawSoftClouds(ctx, dtSec, 2, 0.35);
        }
        break;

      case 'cloudy':
      case 'fog':
        if (!hasPhoto) {
          this.drawSoftClouds(ctx, dtSec, 5, 0.85);
        }
        break;

      case 'rain':
      case 'storm':
        if (!hasPhoto) {
          this.drawSoftClouds(ctx, dtSec, 4, 0.7);
        }
        this.drawRainStreaks(ctx, dtSec, hasPhoto ? 0.65 : 1);
        break;

      case 'snow':
        if (!hasPhoto) {
          this.drawSoftClouds(ctx, dtSec, 3, 0.6);
        }
        this.drawSnowFlakes(ctx, elapsedSec, dtSec);
        break;
    }
  }

  private drawDaySunbeam(ctx: CanvasRenderingContext2D): void {
    const sx = this.width * 0.82;
    const sy = this.height * 0.22;
    const radius = Math.min(this.width, this.height) * 0.7;
    const grad = ctx.createRadialGradient(sx, sy, 4, sx, sy, radius);
    grad.addColorStop(0, 'rgba(255, 250, 230, 0.85)');
    grad.addColorStop(0.35, 'rgba(255, 240, 200, 0.28)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  private drawSoftClouds(
    ctx: CanvasRenderingContext2D,
    dtSec: number,
    count: number,
    scaleAlpha: number,
  ): void {
    const limit = Math.min(count, this.cloudPool.length);
    for (let i = 0; i < limit; i += 1) {
      const c = this.cloudPool[i];
      if (!c) {
        continue;
      }
      if (dtSec > 0) {
        c.x += c.speed * dtSec;
        if (c.x - c.width > this.width) {
          c.x = -c.width * 0.7;
        }
      }
      const cy = c.yRatio * this.height;
      const g = ctx.createRadialGradient(c.x, cy, c.height * 0.1, c.x, cy, c.width * 0.6);
      const a = Math.min(0.65, c.alpha * scaleAlpha);
      g.addColorStop(0, `rgba(255, 255, 255, ${a.toFixed(3)})`);
      g.addColorStop(0.6, `rgba(255, 255, 255, ${(a * 0.4).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.save();
      ctx.translate(c.x, cy);
      ctx.scale(1, c.height / (c.width * 0.55));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, c.width * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawRainStreaks(
    ctx: CanvasRenderingContext2D,
    dtSec: number,
    opacityFactor: number,
  ): void {
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.2;

    for (const r of this.rainPool) {
      if (dtSec > 0) {
        r.y += (r.speed * dtSec) / this.height;
        r.x -= (55 * dtSec) / this.width;
        if (r.y > 1.05) {
          r.y = -0.06;
          r.x = ((r.x % 1) + 1) % 1;
        }
      }
      const px = r.x * this.width;
      const py = r.y * this.height;
      const alpha = (r.alpha * opacityFactor).toFixed(3);
      ctx.strokeStyle = this.photoImgEl.classList.contains('is-loaded')
        ? `rgba(255, 255, 255, ${alpha})`
        : `rgba(2, 132, 199, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 3, py + r.length);
      ctx.stroke();
    }
  }

  private drawSnowFlakes(ctx: CanvasRenderingContext2D, elapsedSec: number, dtSec: number): void {
    for (const f of this.snowPool) {
      if (dtSec > 0) {
        f.y += (f.speedY * dtSec) / this.height;
        if (f.y > 1.05) {
          f.y = -0.05;
        }
      }
      const sway = this.reducedMotion ? 0 : Math.sin(elapsedSec * 1.1 + f.phase) * 8;
      const px = f.x * this.width + sway;
      const py = f.y * this.height;
      ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, f.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
