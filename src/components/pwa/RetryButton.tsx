"use client";

export function RetryButton({ label }: { label: string }) {
  return (
    <button type="button" className="btn-accent" onClick={() => window.location.reload()}>
      {label}
    </button>
  );
}
