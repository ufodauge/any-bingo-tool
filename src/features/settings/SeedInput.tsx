import { useAtom } from "jotai";

import { Eye, EyeOff, RefreshCw } from "lucide-react";
import { useRerollSeed } from "#/features/store/reroll.ts";
import { useSeedValue, useSetSeed } from "#/features/store/seed.ts";
import { seedVisibleAtom } from "#/features/store/seedVisibility.ts";

type Props = {
  boardIndex?: number;
  label?: string;
};

export const SeedInput = ({ boardIndex, label }: Props) => {
  const seed = useSeedValue(boardIndex ?? 0);
  const setSeed = useSetSeed();
  const reroll = useRerollSeed();
  const [seedVisible, setSeedVisible] = useAtom(seedVisibleAtom);

  return (
    <div className="join">
      <div>
        <div className="grid items-center justify-items-end">
          <input
            type="number"
            className={`input input-sm join-item col-end-1 row-end-1 transition-[width] ease-out ${
              seedVisible ? "" : "w-12 text-transparent"
            }`}
            placeholder="seed? (123456)"
            value={seed}
            aria-label={label ? `${label}のボードのシード` : "シード"}
            onChange={(e) =>
              setSeed({ boardIndex: boardIndex ?? 0, seed: e.currentTarget.valueAsNumber })
            }
          />
          <div className="z-10 col-end-1 row-end-1 grid pr-4">
            <label className="swap">
              <input
                type="checkbox"
                checked={seedVisible}
                onChange={(e) => setSeedVisible(e.currentTarget.checked)}
              />
              <span className="swap-on size-4 fill-current">
                <Eye className="size-full" />
              </span>
              <span className="swap-off size-4 fill-current">
                <EyeOff className="size-full" />
              </span>
            </label>
          </div>
        </div>
      </div>
      <button
        className="btn join-item btn-primary btn-sm"
        aria-label={label ? `${label}のボードのシードを変える` : "シードを変える"}
        onClick={() => reroll(boardIndex)}
      >
        <span className="size-4 fill-current stroke-current">
          <RefreshCw className="size-full" />
        </span>
      </button>
    </div>
  );
};
