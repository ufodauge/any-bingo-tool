import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";

import { Icon } from "#/core/ui/Icon.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";

import styles from "#/features/settings/StatusIcon.module.css";

export type LoadStatus = "loading" | "ready" | "error";

const ICONS = { loading: LoaderCircle, ready: CircleCheck, error: CircleAlert } as const;

type Props = {
  status: LoadStatus;
  label: string;
};

export const StatusIcon = ({ status, label }: Props) => (
  <Tooltip label={label}>
    <span role="img" aria-label={label} data-status={status} className={styles.status}>
      <Icon Icon={ICONS[status]} />
    </span>
  </Tooltip>
);
