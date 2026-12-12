import type { Member } from "#/features/store/teamMembers.ts";

export type TeamGroups = Record<string, string[]>;

export const teamGroupKey = (teamId: number) => String(teamId);

export const teamIdOfGroupKey = (key: string) => Number(key);

export const teamGroupsOf = (members: readonly Member[], teamsCount: number): TeamGroups => {
  const groups: TeamGroups = {};
  for (let teamId = 0; teamId < teamsCount; teamId++) {
    groups[teamGroupKey(teamId)] = [];
  }
  for (const member of members) {
    if (!member.enabled) continue;
    (groups[teamGroupKey(member.index)] ??= []).push(member.id);
  }
  return groups;
};

export const membersArrangedByTeams = (
  members: readonly Member[],
  groups: TeamGroups,
): Member[] => {
  const byId = new Map(members.map((member) => [member.id, member]));
  const placedIds = new Set<string>();
  const arranged: Member[] = [];
  for (const [key, ids] of Object.entries(groups)) {
    for (const id of ids) {
      const member = byId.get(id);
      if (!member?.enabled || placedIds.has(id)) continue;
      placedIds.add(id);
      arranged.push({ ...member, index: teamIdOfGroupKey(key) });
    }
  }
  const unplacedEnabled = members.filter((member) => member.enabled && !placedIds.has(member.id));
  const disabled = members.filter((member) => !member.enabled);
  return [...arranged, ...unplacedEnabled, ...disabled];
};
