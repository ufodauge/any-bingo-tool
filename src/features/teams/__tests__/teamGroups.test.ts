import { describe, expect, test } from "vite-plus/test";

import type { Member } from "#/features/store/teamMembers.ts";
import { membersArrangedByTeams, teamGroupsOf } from "#/features/teams/teamGroups.ts";

const member = (id: string, index: number, enabled = true): Member => ({
  id,
  name: id,
  index,
  enabled,
});

const members = [member("a", 0), member("b", 1), member("c", 0), member("x", 0, false)];

describe("teamGroupsOf", () => {
  test("groups enabled member ids by team in order", () => {
    expect(teamGroupsOf(members, 2)).toEqual({ "0": ["a", "c"], "1": ["b"] });
  });

  test("keeps a column for every team up to the count even when empty", () => {
    expect(teamGroupsOf([member("a", 0)], 3)).toEqual({ "0": ["a"], "1": [], "2": [] });
  });

  test("keeps a column for a team id members carry beyond the count", () => {
    expect(teamGroupsOf([member("a", 3)], 2)).toEqual({ "0": [], "1": [], "3": ["a"] });
  });

  test("ignores disabled members", () => {
    expect(teamGroupsOf([member("x", 0, false)], 2)).toEqual({ "0": [], "1": [] });
  });
});

describe("membersArrangedByTeams", () => {
  const view = (arranged: Member[]) => arranged.map((m) => `${m.id}:${m.index}`);

  test("moves a member to another team at the dropped position", () => {
    const arranged = membersArrangedByTeams(members, { "0": ["c"], "1": ["a", "b"] });
    expect(view(arranged)).toEqual(["c:0", "a:1", "b:1", "x:0"]);
  });

  test("reorders within a team", () => {
    const arranged = membersArrangedByTeams(members, { "0": ["c", "a"], "1": ["b"] });
    expect(view(arranged)).toEqual(["c:0", "a:0", "b:1", "x:0"]);
  });

  test("moves a member into an empty team", () => {
    const arranged = membersArrangedByTeams(members, { "0": ["a"], "1": ["b"], "2": ["c"] });
    expect(view(arranged)).toEqual(["a:0", "b:1", "c:2", "x:0"]);
  });

  test("keeps disabled members unchanged after the enabled ones", () => {
    const arranged = membersArrangedByTeams(members, { "0": [], "1": ["a", "b", "c"] });
    expect(arranged.at(-1)).toEqual(member("x", 0, false));
  });

  test("keeps enabled members missing from the groups", () => {
    const arranged = membersArrangedByTeams(members, { "0": ["a"], "1": [] });
    expect(view(arranged)).toEqual(["a:0", "b:1", "c:0", "x:0"]);
  });

  test("does not duplicate a member listed twice", () => {
    const arranged = membersArrangedByTeams(members, { "0": ["a", "b", "c"], "1": ["a"] });
    expect(view(arranged)).toEqual(["a:0", "b:0", "c:0", "x:0"]);
  });
});
