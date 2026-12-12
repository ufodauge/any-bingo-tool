import { useAtomValue, useSetAtom } from "jotai";
import { CircleAlert, CircleCheck, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode, type SubmitEventHandler } from "react";

import {
  addExternalPluginUrlAtom,
  externalPluginStatusesAtom,
  externalPluginUrlsAtom,
  removeExternalPluginUrlAtom,
  type ExternalPluginStatus,
} from "#/features/store/externalPlugins.ts";

const STATUS_VIEWS = {
  loading: { Icon: LoaderCircle, className: "size-5 animate-spin", tip: () => "読み込み中" },
  ready: { Icon: CircleCheck, className: "size-5 text-success", tip: () => "読み込み済み" },
  error: {
    Icon: CircleAlert,
    className: "size-5 text-error",
    tip: (status: ExternalPluginStatus) => (status.status === "error" ? status.message : ""),
  },
} as const;

const StatusIcon = ({ status }: { status: ExternalPluginStatus }): ReactNode => {
  const { Icon, className, tip } = STATUS_VIEWS[status.status];
  return (
    <span className="tooltip" data-tip={tip(status)}>
      <Icon className={className} aria-label={tip(status)} />
    </span>
  );
};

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
    <div className="grid gap-2">
      <form className="join w-full" onSubmit={submit}>
        <input
          type="text"
          className="input input-sm join-item w-full"
          aria-label="外部プラグインの URL"
          placeholder=".wasm"
          value={draft}
          onChange={(e) => setDraft(e.currentTarget.value)}
        />
        <span className="tooltip join-item" data-tip="追加">
          <button
            type="submit"
            className="btn btn-sm btn-primary join-item"
            aria-label="追加"
            disabled={draft.trim() === ""}
          >
            <Plus className="size-5" />
          </button>
        </span>
      </form>
      <ul className="grid gap-1">
        {urls.map((url) => (
          <li key={url} className="flex items-center gap-2">
            <StatusIcon status={statuses[url] ?? { status: "loading" }} />
            <span className="min-w-0 flex-1 truncate" title={url}>
              {url}
            </span>
            <span className="tooltip" data-tip="削除">
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-circle"
                aria-label="削除"
                onClick={() => remove(url)}
              >
                <Trash2 className="size-5" />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
