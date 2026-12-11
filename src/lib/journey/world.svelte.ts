import * as journeyModule from './journey.js';
import * as soundModule from './sound.js';

// the 3D and audio modules are plain JS; give them the small typed surface we use
/* eslint-disable @typescript-eslint/no-explicit-any */
const createJourney = (journeyModule as any).createJourney as (canvas: HTMLCanvasElement, opts: object) => Journey;
const createTechno = (soundModule as any).createTechno as () => Techno;
const ROAD_LENGTH = (journeyModule as any).ROAD_LENGTH as number;
const roadY = (journeyModule as any).roadY as (x: number) => number;

interface Journey {
	label(html: string, x: number, y: number, z: number): void;
	setProgress(p: number): void;
	setEnd(e: number): void;
	setEnergy(v: number): void;
	dispose(): void;
}
interface Techno {
	start(): void;
	stop(): void;
	setLevel(v: number): void;
	beatPhase(): number | null;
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

	mount(canvas: HTMLCanvasElement, labels: HTMLElement, stops: { id: string; name: string; at: number; tag?: string }[]) {
		this.theme = (localStorage.getItem(THEME_KEY) as 'dark' | 'light') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
		document.documentElement.dataset.theme = this.theme;
		try {
			this.journey = createJourney(canvas, { labels, vanUrl: '/camper-van.glb', beat: () => (this.soundOn ? this.techno?.beatPhase() : null) });
			for (const s of stops) {
				const x = s.at * ROAD_LENGTH + (s.id === 'addis' ? 6 : 0);
				const name = s.id === 'addis' ? 'Atmosphere' : s.name;
				const tag = s.tag ?? (s.id === 'addis' ? 'Pickup, Bole' : '');
				this.journey.label(`<b>${name}</b>${tag ? `<span>${tag}</span>` : ''}`, x, roadY(x) + 7.5, -7);
			}
		} catch {
			document.body.classList.add('no-webgl');
		}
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
		return () => this.journey?.dispose();
	}

	focus(progress: number, end = 0) {
		this.journey?.setProgress(progress);
		this.journey?.setEnd(end);
		this.setLevel(progress);
	}

	setLevel(v: number) {
		this.level = v;
		this.techno?.setLevel(v);
		this.journey?.setEnergy(this.soundOn ? v : v * 0.35);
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

	toggleTheme() {
		this.theme = this.theme === 'light' ? 'dark' : 'light';
		document.documentElement.dataset.theme = this.theme;
		localStorage.setItem(THEME_KEY, this.theme);
	}
}

export const world = new World();
