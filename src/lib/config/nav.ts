export interface NavLink {
	href: string;
	label: string;
	line: string;
	group: 'Before you go' | 'Your trip';
}

/** The full-screen menu. Features add their entry here. */
export const navLinks: NavLink[] = [
	{ href: '/', label: 'The road', line: 'Addis to Langano, as you scroll', group: 'Before you go' },
	{ href: '/tickets', label: 'Tickets', line: 'One chapter, or the Eclipse family', group: 'Before you go' },
	{ href: '/field-manual', label: 'Field manual', line: 'What to pack and how the camp works', group: 'Before you go' },
	{ href: '/record', label: 'The record', line: 'Every chapter since the first', group: 'Before you go' },
	{ href: '/merch', label: 'Merch', line: 'Shirts, caps and things for the tent', group: 'Before you go' },
	{ href: '/visualiser', label: 'Visualiser', line: 'Turns the music in the room into light', group: 'Before you go' },
	{ href: '/bookings', label: 'My booking', line: 'Change or cancel your room or tent', group: 'Your trip' },
	{ href: '/shuttle', label: 'Bus to Langano', line: 'Save a seat on the bus from Atmosphere', group: 'Your trip' },
	{ href: '/bus', label: 'Where’s the bus?', line: 'Follow the bus live on the day', group: 'Your trip' }
];
