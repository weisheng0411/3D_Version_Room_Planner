type Props = {
    percentage: number;
    bytes: number;
};

export const megabytes = (bytes: number) =>
    `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** How far a file upload has got, then a note while the server checks it. */
export default function UploadProgress({ percentage, bytes }: Props) {
    return (
        <div
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percentage}
            className="grid gap-1.5"
        >
            <div className="flex justify-between text-xs text-umber tabular-nums">
                <span>
                    {percentage < 100
                        ? `Uploading ${megabytes(bytes)}…`
                        : 'Checking the model…'}
                </span>
                <span>{percentage}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-sand">
                <div
                    className="h-full rounded-full bg-brand transition-[width] duration-200 ease-out"
                    style={{ width: `${percentage}%` }}
                />
            </div>
        </div>
    );
}
