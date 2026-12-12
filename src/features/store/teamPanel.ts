import { atomWithStorage } from "jotai/utils";

export const teamPanelOpenAtom = atomWithStorage("team:panel-open", true, undefined, {
  getOnInit: true,
});
