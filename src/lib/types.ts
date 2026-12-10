// Shared domain model for the Eclipse site.
// Every feature (accommodation bookings, shuttle pickup, ...) hangs off the
// same Attendee record, keyed by attendee id.

export type ISODate = string; // YYYY-MM-DD
export type ISODateTime = string; // full ISO timestamp

export interface Edition {
	id: string;
	name: string;
	location: string;
	/** First night of the festival. */
	startDate: ISODate;
	/** Day everyone heads home (check-out day). */
	endDate: ISODate;
}

export interface Attendee {
	id: string;
	name: string;
	email: string;
	phone?: string;
	createdAt: ISODateTime;
}

export type AccommodationKind = 'room' | 'tent';

export interface AccommodationOption {
	id: string;
	editionId: string;
	kind: AccommodationKind;
	name: string;
	tagline: string;
	/** Max people per unit. */
	capacity: number;
	/** Price per unit per night, in ETB. */
	pricePerNight: number;
	/** How many of these units exist for the edition. */
	totalUnits: number;
	emoji: string;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingEvent {
	at: ISODateTime;
	action: 'created' | 'changed' | 'cancelled';
	detail: string;
}

export interface AccommodationBooking {
	/** Human friendly reference, e.g. ECL-7K3Q9. */
	ref: string;
	attendeeId: string;
	editionId: string;
	optionId: string;
	checkIn: ISODate;
	checkOut: ISODate;
	guests: number;
	status: BookingStatus;
	/** Current price of the stay, in ETB. */
	total: number;
	/** What the attendee has paid so far, in ETB. */
	amountPaid: number;
	/** Refund owed on cancellation, in ETB. */
	refundAmount?: number;
	createdAt: ISODateTime;
	updatedAt: ISODateTime;
	cancelledAt?: ISODateTime;
	history: BookingEvent[];
}
