export interface NavLink {
	href: string;
	label: string;
}

/** Top navigation. Features add their entry here. */
export const navLinks: NavLink[] = [
	{ href: '/', label: 'The trip' },
	{ href: '/tickets', label: 'Tickets' },
	{ href: '/bookings', label: 'My booking' },
	{ href: '/record', label: 'The record' },
	{ href: '/field-manual', label: 'Field manual' },
	{ href: '/merch', label: 'Merch' }
];
