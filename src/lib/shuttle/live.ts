import type { BusStatus, ShuttleSettings } from './types.ts';

/** The public shape of a bus, as served by /api/bus. */
export interface LiveBus {
	id: string;
	busName: string;
	departsAt: string;
	status: BusStatus;
	progress: number;
	note: string;
	updatedAt: string;
	pickupName: string;
}

export interface LiveData {
	trips: LiveBus[];
	settings: ShuttleSettings;
}
