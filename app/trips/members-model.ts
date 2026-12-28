import type { Board } from "./group-model";
import type { Trip } from "./model";
export type Role = "Viewer" | "Editor";
export type Participant = { id: string; name: string; role: Role };
export type Personal = Pick<Trip, "bags" | "home" | "notes">;
export type Invite = { id: string; role: Role; expires: number };
export type Team = {
  seen?: Record<string, string>;
  board?: Board;
  id: string;
  trip: string;
  members: (Participant & { personal?: Personal })[];
  invites: (Invite & { digest: string })[];
};
export type Access = {
  seen?: string;
  board?: Board;
  roster: { id: string; name: string }[];
  id: string;
  owner: string;
  trip: string;
  role: Role | "Owner";
  revision: string;
  members?: Participant[];
  invites?: Invite[];
};
export type Snapshot = { plans: Trip[]; revision: string | null; access: Access[]; shared: Trip[] };
