import { useAtom, useAtomValue } from "jotai";
import { Link2, RotateCcw } from "lucide-react";
import { useState } from "react";

import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconField } from "#/core/ui/IconField.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { StatusIcon, type LoadStatus } from "#/features/settings/StatusIcon.tsx";
import {
  DEFAULT_ICON_RESOURCE_URL,
  iconResourceStatusAtom,
  iconResourceUrlAtom,
  type IconResourceStatus,
} from "#/features/store/iconResource.ts";
import { commonMessages } from "#/messages/common.ts";
import { iconsMessages } from "#/messages/icons.ts";

import styles from "#/features/icons/IconResourceUrlInput.module.css";

const statusLabelOf = (status: IconResourceStatus): string => {
  switch (status.status) {
    case "loading":
      return commonMessages.loading;
    case "ready":
      return iconsMessages.resource.count(status.count);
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
    <IconField Icon={Link2} label={iconsMessages.resource.source}>
      <div className={styles.source}>
        <TextInput
          aria-label={iconsMessages.resource.source}
          className={styles.url}
          placeholder={iconsMessages.resource.urlPlaceholder}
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
          label={iconsMessages.resource.resetUrl}
          onClick={() => {
            setDraft(DEFAULT_ICON_RESOURCE_URL);
            setResourceUrl(DEFAULT_ICON_RESOURCE_URL);
          }}
        />
      </div>
    </IconField>
  );
};
