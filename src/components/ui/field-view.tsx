import React from "react";

type FieldViewProps = {
  label: string;
  value: string;
  className?: string;
};

const FieldView = ({ label, value, className }: FieldViewProps) => {
  return (
    <div className={`space-y-1 ${className}`}>
      <p className="text-xs uppercase tracking-wide text-foreground/60">
        {label}
      </p>
      <p className="text-sm font-medium wrap-break-word">{value}</p>
    </div>
  );
};

export default FieldView;
