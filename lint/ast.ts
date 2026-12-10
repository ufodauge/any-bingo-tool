export interface AnyNode {
  type: string;
  parent?: AnyNode;
  [key: string]: unknown;
}

interface MemberNode extends AnyNode {
  property: AnyNode & { name?: string; value?: unknown };
  computed: boolean;
}

export const staticMemberName = (member: MemberNode): string | undefined => {
  const name = member.computed ? member.property.value : member.property.name;
  return typeof name === "string" ? name : undefined;
};
