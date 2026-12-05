import { UploadCloud } from 'lucide-react';
import type { ReactNode } from 'react';
import { useId, useState } from 'react';
import { FieldError } from '@/components/site/site-field';
import { cn } from '@/lib/utils';

type Props = {
    label: string;
    hint: string;
    accept: string;
    multiple?: boolean;
    disabled?: boolean;
    error?: string;
    onFiles: (files: File[]) => void;
    children?: ReactNode;
};

/**
 * A drop area that is also a plain file input: click, keyboard or drag a
 * file onto it. What was chosen is shown by the caller as `children`.
 */
export default function FileDrop({
    label,
    hint,
    accept,
    multiple = false,
    disabled = false,
    error,
    onFiles,
    children,
}: Props) {
    const id = useId();
    const [isOver, setIsOver] = useState(false);

    return (
        <div className="grid gap-2">
            <label
                htmlFor={id}
                onDragOver={(event) => {
                    event.preventDefault();
                    setIsOver(!disabled);
                }}
                onDragLeave={() => setIsOver(false)}
                onDrop={(event) => {
                    event.preventDefault();
                    setIsOver(false);

                    if (!disabled) {
                        onFiles(Array.from(event.dataTransfer.files));
                    }
                }}
                className={cn(
                    'grid cursor-pointer justify-items-center gap-2 rounded-[6px] border border-dashed px-6 py-8 text-center transition-colors duration-200',
                    'focus-within:border-espresso/60 focus-within:shadow-[0_0_0_3px_rgb(180_83_42/0.12)]',
                    isOver
                        ? 'border-brand bg-brand/[0.06]'
                        : error
                          ? 'border-warning/70 bg-paper'
                          : 'border-espresso/25 bg-paper hover:border-espresso/50',
                    disabled && 'cursor-not-allowed opacity-60',
                )}
            >
                <UploadCloud className="size-6 text-umber" aria-hidden="true" />
                <span className="text-sm font-medium text-espresso">
                    {label}
                </span>
                <span className="text-xs text-umber">{hint}</span>
                <input
                    id={id}
                    type="file"
                    accept={accept}
                    multiple={multiple}
                    disabled={disabled}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    onChange={(event) => {
                        onFiles(Array.from(event.target.files ?? []));
                        event.target.value = '';
                    }}
                    className="sr-only"
                />
            </label>
            {children}
            <FieldError id={`${id}-error`} message={error} />
        </div>
    );
}
