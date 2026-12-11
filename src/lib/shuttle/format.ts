const TZ = 'Africa/Addis_Ababa';

export function formatDeparture(iso: string) {
	return new Intl.DateTimeFormat('en-GB', {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit',
		timeZone: TZ
	}).format(new Date(iso));
}

export function formatTime(iso: string) {
	return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(
		new Date(iso)
	);
}

export function ago(iso: string, now = Date.now()) {
	const m = Math.round((now - new Date(iso).getTime()) / 60000);
	if (m < 1) return 'just now';
	if (m < 60) return `${m} min ago`;
	const h = Math.round(m / 60);
	return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

/** Addis Ababa is UTC+3 all year. Convert a datetime-local value to ISO and back. */
export function addisLocalToIso(local: string) {
	const d = new Date(`${local}:00+03:00`);
	return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function isoToAddisLocal(iso: string) {
	return new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 16);
}
