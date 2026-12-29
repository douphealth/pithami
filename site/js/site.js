/* Two switches of the owner. While both are false the app asks the server for nothing at all: no payment, no counting, no question about it.
   Turn them on only together with the settings that docs/PAYMENTS.md names; the server checks again and stays closed when one is missing. */
export const SITE = { pay: false, count: false };
