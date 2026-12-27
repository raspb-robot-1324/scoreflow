import type { Role } from "./types";

/** Where each kind of account does its work. */
export const HOME: Record<Role, string> = {
  unassigned: "/join",
  participant: "/submit",
  voter: "/vote",
  judge: "/judge",
  entrepreneur: "/prize",
  admin: "/admin",
};
