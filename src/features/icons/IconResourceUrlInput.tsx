import { useAtom, useAtomValue } from "jotai";
import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { Field } from "#/core/ui/Field.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { StatusIcon, type LoadStatus } from "#/features/settings/StatusIcon.tsx";
import {
  DEFAULT_ICON_RESOURCE_URL,
  iconResourceStatusAtom,
  iconResourceUrlAtom,
  type IconResourceStatus,
} from "#/features/store/iconResource.ts";

import styles from "#/features/icons/IconResourceUrlInput.module.css";

const statusLabelOf = (status: IconResourceStatus): string => {
  switch (status.status) {
    case "loading":
      return "読み込み中";
    case "ready":
      return `${status.count}件`;
    case "error":
      return status.message;
  }
};

export const IconResourceUrlInput = () => {
  const [resourceUrl, setResourceUrl] = useAtom(iconResourceUrlAtom);
  const status = useAtomValue(iconResourceStatusAtom);
  const [draft, setDraft] = useState(resourceUrl);
  const kind: LoadStatus = status.status;

  const commit = () => {
    const value = draft.trim();
    if (value === "") {
      setDraft(resourceUrl);
      return;
    }
    setResourceUrl(value);
  };

  return (
    <Field label="読み込み元" group>
      <div className={styles.source}>
        <TextInput
          className={styles.url}
          placeholder="アイコンセットの JSON URL"
          value={draft}
          onChange={(e) => setDraft(e.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
        />
        <StatusIcon status={kind} label={statusLabelOf(status)} />
        <IconButton
          Icon={RotateCcw}
          label="既定に戻す"
          onClick={() => {
            setDraft(DEFAULT_ICON_RESOURCE_URL);
            setResourceUrl(DEFAULT_ICON_RESOURCE_URL);
          }}
        />
      </div>
    </Field>
  );
};
