import type { PortId } from "#/port.ts";
import type { TileKey } from "#/topology/topology.ts";

export type Op =
  | { readonly kind: "set-state"; readonly value: unknown }
  | { readonly kind: "set-local"; readonly value: unknown }
  | { readonly kind: "command"; readonly port: PortId; readonly command: unknown }
  | {
      readonly kind: "relocate-tile";
      readonly boardIndex: number;
      readonly from: TileKey;
      readonly to: TileKey;
      readonly features: readonly number[];
    };

export type Verdict =
  | { readonly kind: "allow" }
  | { readonly kind: "deny"; readonly strength: DenialStrength };

export type DenialStrength = "block" | "hint";

export const ALLOW: Verdict = { kind: "allow" };

export const deny = (strength: DenialStrength): Verdict => ({ kind: "deny", strength });

export const NO_OPS: readonly Op[] = [];
