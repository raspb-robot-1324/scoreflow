/** What changes from one year to the next. */
export const EDITION = {
  brand: "BrébeufHx",
  number: "10.0",
  /** Friday at 17:00, Montréal time. The home page counts down to it. */
  kickoff: "2027-01-08T17:00:00-05:00",
  website: "https://brebeufhackathon.com",
  timeZone: "America/Toronto",
} as const;

export const EDITION_NAME = `${EDITION.brand} ${EDITION.number}`;
