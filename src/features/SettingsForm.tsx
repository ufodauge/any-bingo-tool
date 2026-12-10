import { useAtomValue } from "jotai";

import { SettingsPanels } from "../core/plugin/panels";
import { IconResourceUrlInput } from "./icons/IconResourceUrlInput";
import { OpenEditIconsButton } from "./icons/OpenEditIconsButton";
import { GridSizeSelector } from "./settings/GridSizeSelector";
import { LayoutModeSelector } from "./settings/LayoutModeSelector";
import { KeepMarksOnSeedChangeToggle } from "./settings/KeepMarksOnSeedChangeToggle";
import { MarkerColorSetters } from "./settings/MarkerColorSetters";
import { SampleRandomizedCopyToggle } from "./settings/SampleRandomizedCopyToggle";
import { SeedScopeToggle } from "./settings/SeedScopeToggle";
import { ThemePicker } from "./settings/ThemePicker";
import { useSetMarkerColors } from "./store/colors/colors";
import { layoutModeAtom } from "./store/layoutMode";

export const SettingsForm = () => {
  const setMarkerColors = useSetMarkerColors();
  // 自由な形のときは幅・高さを別々に持つので、正方形の大きさの選択は出さない
  const layoutMode = useAtomValue(layoutModeAtom);

  const addColor = () => {
    const value = `#${Math.floor(Math.random() * 0x1000000)
      .toString(16)
      .padStart(6, "0")}`;
    if (setMarkerColors({ action: "try-add", value }) === false) {
      console.error("failed to add color");
    }
  };

  return (
    <div className="grid gap-2">
      <h3 className="text-2xl font-bold">設定</h3>
      <div className="grid gap-2 px-4">
        <fieldset className="fieldset">
          <legend className="fieldset-legend">テーマ</legend>
          <div className="grid gap-2 px-2">
            <ThemePicker />
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="fieldset-legend">マス目の数</legend>
          <div className="grid items-center gap-2 px-2">
            {layoutMode !== "shape" && <GridSizeSelector />}
            <LayoutModeSelector />
            <SettingsPanels group="grid" />
            <SampleRandomizedCopyToggle />
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="fieldset-legend">シード</legend>
          <div className="grid items-center gap-2 px-2">
            <SeedScopeToggle />
            <KeepMarksOnSeedChangeToggle />
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="fieldset-legend">アイコンセットの読み込み元</legend>
          <div className="grid gap-2 px-2">
            <IconResourceUrlInput />
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="fieldset-legend">出現する要素</legend>
          <div className="grid gap-2 px-2">
            <OpenEditIconsButton />
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="fieldset-legend">マーカーの色設定</legend>
          <div className="grid gap-2 px-2">
            <MarkerColorSetters />
            <button className="btn btn-primary" onClick={addColor}>
              色を追加
            </button>
          </div>
        </fieldset>
      </div>
    </div>
  );
};
