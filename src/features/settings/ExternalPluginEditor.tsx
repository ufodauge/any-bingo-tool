import { useAtomValue, useSetAtom } from "jotai";
import { BookOpen, Plus, Trash2 } from "lucide-react";
import {
  startTransition,
  useState,
  ViewTransition,
  type ReactNode,
  type SubmitEventHandler,
} from "react";

import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconLink } from "#/core/ui/IconLink.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { PLUGIN_GUIDE_URL } from "#/features/settings/pluginGuide.ts";
import { StatusIcon, type LoadStatus } from "#/features/settings/StatusIcon.tsx";
import {
  addExternalPluginUrlAtom,
  externalPluginStatusesAtom,
  externalPluginUrlsAtom,
  removeExternalPluginUrlAtom,
  type ExternalPluginStatus,
} from "#/features/store/externalPlugins.ts";
import { commonMessages } from "#/messages/common.ts";
import { settingsMessages } from "#/messages/settings.ts";

import styles from "#/features/settings/ExternalPluginEditor.module.css";

const STATUS_LABELS = {
  loading: commonMessages.loading,
  ready: settingsMessages.externalPlugin.ready,
} as const;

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
    startTransition(() => add(draft));
    setDraft("");
  };

  return (
    <div className={styles.editor}>
      <form className={styles.form} onSubmit={submit}>
        <TextInput
          aria-label={settingsMessages.externalPlugin.url}
          placeholder={settingsMessages.externalPlugin.urlPlaceholder}
          value={draft}
          onChange={(e) => setDraft(e.currentTarget.value)}
        />
        <IconButton
          Icon={Plus}
          label={commonMessages.add}
          variant="default"
          type="submit"
          disabled={draft.trim() === ""}
        />
        <IconLink
          Icon={BookOpen}
          label={settingsMessages.externalPlugin.guide}
          href={PLUGIN_GUIDE_URL}
        />
      </form>
      {urls.length > 0 && (
        <ul className={styles.list}>
          {urls.map((url) => {
            const status: ExternalPluginStatus = statuses[url] ?? { status: "loading" };
            const kind: LoadStatus = status.status;
            return (
              <ViewTransition key={url} name={`plugin-${url}`} enter="pop" exit="pop">
                <li className={styles.item}>
                  <StatusIcon status={kind} label={statusLabelOf(status)} />
                  <span className={styles.url} title={url}>
                    {url}
                  </span>
                  <IconButton
                    Icon={Trash2}
                    label={commonMessages.remove}
                    onClick={() => startTransition(() => remove(url))}
                  />
                </li>
              </ViewTransition>
            );
          })}
        </ul>
      )}
    </div>
  );
};
