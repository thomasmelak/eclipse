import * as soundModule from './sound.js';

// the 3D and audio modules are plain JS; give them the small typed surface we use
/* eslint-disable @typescript-eslint/no-explicit-any */
const createTechno = (soundModule as any).createTechno as () => Techno;
// the 3D road is by far the heaviest part of the site, so it is only fetched once the page is on screen
const loadJourney = () =>
	import('./journey.js') as Promise<any> as Promise<{
		createJourney(canvas: HTMLCanvasElement, opts: object): Promise<Journey>;
		ROAD_LENGTH: number;
		roadY(x: number): number;
	}>;

interface Journey {
	label(html: string, x: number, y: number, z: number): void;
	setProgress(p: number): void;
	setEnd(e: number): void;
	setEnergy(v: number): void;
	setTheme(t: 'dark' | 'light'): void;
	setPaused(v: boolean): void;
	enableMotion(): void;
	dispose(): void;
}
interface Techno {
	start(): void;
	stop(): void;
	setLevel(v: number): void;
	beatPhase(): number | null;
	bands(): { low: number; mid: number; high: number; beat: number } | null;
}

const THEME_KEY = 'eclipse-theme';
const SOUND_KEY = 'eclipse-sound';

/** The shared 3D road behind every page, plus the soundtrack and colour scheme. Browser only. */
class World {
	journey: Journey | null = null;
	techno: Techno | null = null;
	soundOn = $state(false);
	askSound = $state(false);
	theme = $state<'dark' | 'light'>('dark');
	level = 0;
	private progress = 0;
	private end = 0;
	private paused = false;

	mount(canvas: HTMLCanvasElement, labels: HTMLElement, stops: { id: string; name: string; at: number; tag?: string }[]) {
		this.theme = (localStorage.getItem(THEME_KEY) as 'dark' | 'light') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
		this.paintPage();
		const left = new AbortController();
		const build = async () => {
			try {
				const { createJourney, ROAD_LENGTH, roadY } = await loadJourney();
				left.signal.throwIfAborted();
				const road = await createJourney(canvas, { labels, vanUrl: '/camper-van.glb', signal: left.signal, beat: () => (this.soundOn ? this.techno?.beatPhase() : null), bands: () => (this.soundOn ? this.techno?.bands() : null) });
				for (const s of stops) {
					const x = s.at * ROAD_LENGTH + (s.id === 'addis' ? 6 : 0);
					const name = s.id === 'addis' ? 'Atmosphere' : s.name;
					const tag = s.tag ?? (s.id === 'addis' ? 'Pickup, Bole' : '');
					road.label(`<b>${name}</b>${tag ? `<span>${tag}</span>` : ''}`, x, roadY(x) + 7.5, -7);
				}
				this.journey = road;
				// catch up with whatever happened while it was being built
				road.setTheme(this.theme);
				road.setPaused(this.paused || document.hidden);
				this.focus(this.progress, this.end);
			} catch (err) {
				if (left.signal.aborted) return;
				console.warn('3D did not start', err);
				document.body.classList.add('no-webgl');
			}
		};
		const whenIdle = () => ('requestIdleCallback' in window ? requestIdleCallback(build, { timeout: 2000 }) : setTimeout(build, 200));
		if (document.readyState === 'complete') whenIdle();
		else addEventListener('load', whenIdle, { once: true, signal: left.signal });
		const saved = localStorage.getItem(SOUND_KEY);
		this.askSound = !saved;
		if (saved === 'on') {
			const resume = () => {
				removeEventListener('pointerdown', resume);
				removeEventListener('keydown', resume);
				this.startSound();
			};
			addEventListener('pointerdown', resume);
			addEventListener('keydown', resume);
		}
		// leave the tab and everything stops: no drawing, no sound. Come back and it picks up where it was.
		const onVisibility = () => {
			if (document.hidden) {
				this.journey?.setPaused(true);
				if (this.soundOn) this.techno?.stop();
			} else {
				this.journey?.setPaused(this.paused);
				if (this.soundOn) {
					this.techno?.setLevel(this.level);
					this.techno?.start();
				}
			}
		};
		document.addEventListener('visibilitychange', onVisibility);
		// iOS only hands out phone tilt after asking, from a tap
		const askMotion = () => {
			if (!this.journey) return;
			this.journey.enableMotion();
			removeEventListener('touchend', askMotion);
		};
		addEventListener('touchend', askMotion);
		return () => {
			document.removeEventListener('visibilitychange', onVisibility);
			removeEventListener('touchend', askMotion);
			left.abort();
			this.journey?.dispose();
			this.journey = null;
		};
	}

	focus(progress: number, end = 0) {
		this.progress = progress;
		this.end = end;
		this.journey?.setProgress(progress);
		this.journey?.setEnd(end);
		this.setLevel(progress);
	}

	setLevel(v: number) {
		this.level = v;
		this.techno?.setLevel(v);
		// the land only moves with the music when the music is on
		this.journey?.setEnergy(this.soundOn ? v : 0);
	}

	startSound() {
		try {
			this.techno ??= createTechno();
			this.techno.setLevel(this.level);
			this.techno.start();
			this.soundOn = true;
		} catch {
			this.soundOn = false;
		}
		this.askSound = false;
		localStorage.setItem(SOUND_KEY, this.soundOn ? 'on' : 'off');
		this.setLevel(this.level);
	}

	stopSound() {
		this.techno?.stop();
		this.soundOn = false;
		this.askSound = false;
		localStorage.setItem(SOUND_KEY, 'off');
		this.setLevel(this.level);
	}

	/** Stop drawing the 3D while something covers the whole screen. */
	pause(v: boolean) {
		this.paused = v;
		this.journey?.setPaused(v);
	}

	/** Colours the page, and the browser's own bar around it on a phone. */
	private paintPage() {
		document.documentElement.dataset.theme = this.theme;
		document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = this.theme === 'light' ? '#ece6d9' : '#0b0b0a';
	}

	toggleTheme() {
		this.theme = this.theme === 'light' ? 'dark' : 'light';
		this.paintPage();
		localStorage.setItem(THEME_KEY, this.theme);
		// fade the world out, swap its palette, fade it back in
		const canvas = document.querySelector('.world');
		const t = this.theme;
		if (canvas && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
			canvas.classList.add('swap');
			setTimeout(() => {
				this.journey?.setTheme(t);
				canvas.classList.remove('swap');
			}, 260);
		} else this.journey?.setTheme(t);
	}
}

export const world = new World();
