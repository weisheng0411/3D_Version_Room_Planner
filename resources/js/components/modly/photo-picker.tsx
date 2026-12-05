import { Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FieldError } from '@/components/site/site-field';

type Props = {
    file: File | null;
    onChange: (file: File | null) => void;
    error?: string;
    disabled?: boolean;
    hint: string;
};

/**
 * A photo input with a preview. Clicking the preview picks another photo.
 */
export function PhotoPicker({ file, onChange, error, disabled, hint }: Props) {
    const [preview, setPreview] = useState<string | null>(null);

    useEffect(() => {
        if (!file) {
            setPreview(null);

            return;
        }

        const url = URL.createObjectURL(file);
        setPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [file]);

    return (
        <div className="grid gap-2">
            <label
                className="relative grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-[6px] border bg-paper text-center text-umber"
                style={{
                    borderColor: error
                        ? 'var(--color-warning)'
                        : 'var(--color-hairline)',
                }}
            >
                {preview ? (
                    <img
                        src={preview}
                        alt="Selected photo"
                        className="size-full object-contain p-4"
                    />
                ) : (
                    <span className="grid place-items-center gap-3 p-6">
                        <Upload className="size-8" aria-hidden="true" />
                        Click to choose a photo
                    </span>
                )}
                <input
                    id="image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                        onChange(event.target.files?.[0] ?? null)
                    }
                    className="sr-only"
                    disabled={disabled}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'image-error' : undefined}
                />
            </label>
            <p className="text-xs text-umber">
                {preview ? 'Click the photo to choose another. ' : ''}
                {hint}
            </p>
            <FieldError id="image-error" message={error} />
        </div>
    );
}
