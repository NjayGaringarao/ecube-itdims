import type { PictureSaveProgress } from "../lib/profile-picture";

const progressLabels: Record<PictureSaveProgress["phase"], string> = {
  preparing: "Preparing picture upload.",
  uploading: "Uploading picture.",
  confirming: "Confirming picture upload.",
  saving: "Verifying the picture and saving the profile.",
};

export const PictureProgress = ({ progress }: { progress: PictureSaveProgress }) => {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const determinate = progress.phase === "uploading";
  const transferred = progress.phase === "confirming";
  const percent = progress.percent ?? 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-sm bg-black/50 text-white">
      <div
        role="progressbar"
        aria-label="Profile picture upload progress"
        aria-valuemin={determinate || transferred ? 0 : undefined}
        aria-valuemax={determinate || transferred ? 100 : undefined}
        aria-valuenow={determinate || transferred ? percent : undefined}
        className="relative size-28"
      >
        <svg aria-hidden="true" viewBox="0 0 100 100" className="size-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            className="opacity-25"
          />
          {(determinate || transferred) && (
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - percent / 100)}
            />
          )}
          {!determinate && (
            <circle
              cx="50"
              cy="50"
              r={transferred ? 32 : radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={transferred ? "48 154" : "66 198"}
              className="origin-center animate-spin"
            />
          )}
        </svg>
        {(determinate || transferred) && (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
            {percent}%
          </span>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {progressLabels[progress.phase]}
      </span>
    </div>
  );
};
