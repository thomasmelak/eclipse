export interface NavLink {
	href: string;
	label: string;
}

/** Top navigation. Features add their entry here. */
export const navLinks: NavLink[] = [
	{ href: '/', label: 'The Journey' },
	{ href: '/shuttle', label: 'Shuttle' }
];
