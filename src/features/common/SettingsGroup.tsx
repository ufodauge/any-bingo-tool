import type { ReactNode } from "react";

import { Group } from "#/core/ui/Group.tsx";

type Props = {
  legend: string;
  children: ReactNode;
};

export const SettingsGroup = ({ legend, children }: Props) => (
  <Group legend={legend}>{children}</Group>
);
