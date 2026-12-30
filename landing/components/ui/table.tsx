import * as React from "react";

export function Table({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-left text-sm text-gray-700">{children}</table>
    </div>
  );
}
type TableCellProps = {
  children: React.ReactNode;
  className?: string;
};

type TableRowProps = {
  children: React.ReactNode;
  className?: string;
};

export function TableCell({ children, className = "" }: TableCellProps) {
  // return <td className={`px-4 py-3 ${className}`.trim()}>{children}</td>;
  return <td className={`px-4 py-3 ${className}`.trim()}>{children}</td>;
}

export function TableHeader({ children }: { children: React.ReactNode }) {
  return <thead className="bg-gray-100 text-xs uppercase text-gray-500">{children}</thead>;
}

export function TableRow({ children, className = "" }: TableRowProps) {
  return <tr className={className.trim()}>{children}</tr>;
}

export function TableHead({ children }: { children: React.ReactNode }) {
  return <th className="px-4 py-3">{children}</th>;
}

export function TableBody({ children }: { children: React.ReactNode }) {
  return <tbody>{children}</tbody>;
}
