import { useAtomValue, useSetAtom } from "jotai";
import { Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode, type SubmitEventHandler } from "react";

import { IconButton } from "#/core/ui/IconButton.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { StatusIcon, type LoadStatus } from "#/features/settings/StatusIcon.tsx";
import {
  addExternalPluginUrlAtom,
  externalPluginStatusesAtom,
  externalPluginUrlsAtom,
  removeExternalPluginUrlAtom,
  type ExternalPluginStatus,
} from "#/features/store/externalPlugins.ts";

import styles from "#/features/settings/ExternalPluginEditor.module.css";

const STATUS_LABELS = { loading: "読み込み中", ready: "読み込み済み" } as const;

const statusLabelOf = (status: ExternalPluginStatus): string =>
  status.status === "error" ? status.message : STATUS_LABELS[status.status];

export const ExternalPluginEditor = (): ReactNode => {
  const urls = useAtomValue(externalPluginUrlsAtom);
  const statuses = useAtomValue(externalPluginStatusesAtom);
  const add = useSetAtom(addExternalPluginUrlAtom);
  const remove = useSetAtom(removeExternalPluginUrlAtom);
  const [draft, setDraft] = useState("");

  const submit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    add(draft);
    setDraft("");
  };

  return (
    <div className={styles.editor}>
      <form className={styles.form} onSubmit={submit}>
        <TextInput
          aria-label="外部プラグインの URL"
          placeholder=".wasm"
          value={draft}
          onChange={(e) => setDraft(e.currentTarget.value)}
        />
        <IconButton
          Icon={Plus}
          label="追加"
          variant="default"
          type="submit"
          disabled={draft.trim() === ""}
        />
      </form>
      {urls.length > 0 && (
        <ul className={styles.list}>
          {urls.map((url) => {
            const status: ExternalPluginStatus = statuses[url] ?? { status: "loading" };
            const kind: LoadStatus = status.status;
            return (
              <li key={url} className={styles.item}>
                <StatusIcon status={kind} label={statusLabelOf(status)} />
                <span className={styles.url} title={url}>
                  {url}
                </span>
                <IconButton Icon={Trash2} label="削除" onClick={() => remove(url)} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
