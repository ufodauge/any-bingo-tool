import type { ReactNode } from "react";

type Props = {
  legend: string;
  centered?: boolean;
  children: ReactNode;
};

export const SettingsGroup = ({ legend, centered = false, children }: Props) => (
  <fieldset className="fieldset">
    <legend className="fieldset-legend">{legend}</legend>
    <div className={`grid ${centered ? "items-center " : ""}gap-2 px-2`}>{children}</div>
  </fieldset>
);
