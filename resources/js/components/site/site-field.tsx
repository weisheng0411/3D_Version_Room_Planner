import { AlertCircle, Check, ChevronDown, Eye, EyeOff } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const inputClasses = (hasError: boolean): string =>
    cn(
        'h-12 w-full rounded-[6px] border bg-paper px-4 text-base text-espresso placeholder:text-umber/45 sm:text-[15px]',
        'transition-[border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none',
        'focus:outline-none',
        hasError
            ? 'border-warning/70 focus:border-warning focus:shadow-[0_0_0_3px_rgb(180_35_24/0.12)]'
            : 'border-hairline hover:border-espresso/30 focus:border-espresso/60 focus:shadow-[0_0_0_3px_rgb(180_83_42/0.12)]',
    );

export function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) {
        return null;
    }

    return (
        <p
            id={id}
            role="alert"
            className="flex animate-panel-in items-start gap-1.5 text-sm text-warning motion-reduce:animate-none"
        >
            <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
            />
            {message}
        </p>
    );
}

type FieldProps = Omit<ComponentProps<'input'>, 'id'> & {
    id: string;
    label: string;
    error?: string;
    /** Sits at the right of the label row, e.g. a "Forgot password?" link. */
    aside?: ReactNode;
    /** A short unit inside the box, before the value, e.g. "RM". */
    prefix?: string;
};

function FieldShell({
    id,
    label,
    error,
    aside,
    children,
}: Pick<FieldProps, 'id' | 'label' | 'error' | 'aside'> & {
    children: ReactNode;
}) {
    return (
        <div className="grid gap-2">
            <div className="flex items-baseline justify-between gap-3">
                <label
                    htmlFor={id}
                    className="text-sm font-medium text-espresso"
                >
                    {label}
                </label>
                {aside}
            </div>
            {children}
            <FieldError id={`${id}-error`} message={error} />
        </div>
    );
}

export function TextField({
    id,
    label,
    error,
    aside,
    prefix,
    className,
    ...props
}: FieldProps) {
    const input = (
        <input
            {...props}
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cn(
                inputClasses(Boolean(error)),
                prefix && 'pl-13',
                className,
            )}
        />
    );

    return (
        <FieldShell id={id} label={label} error={error} aside={aside}>
            {prefix ? (
                <div className="relative">
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-mono text-xs tracking-[0.08em] text-umber"
                    >
                        {prefix}
                    </span>
                    {input}
                </div>
            ) : (
                input
            )}
        </FieldShell>
    );
}

export function PasswordField({
    id,
    label,
    error,
    aside,
    className,
    ...props
}: Omit<FieldProps, 'type'>) {
    const [isVisible, setIsVisible] = useState(false);

    return (
        <FieldShell id={id} label={label} error={error} aside={aside}>
            <div className="relative">
                <input
                    {...props}
                    id={id}
                    type={isVisible ? 'text' : 'password'}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className={cn(
                        inputClasses(Boolean(error)),
                        'pr-12',
                        className,
                    )}
                />
                <button
                    type="button"
                    onClick={() => setIsVisible((visible) => !visible)}
                    aria-label={isVisible ? 'Hide password' : 'Show password'}
                    aria-pressed={isVisible}
                    className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-[4px] text-umber/70 transition-colors duration-200 hover:text-espresso focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none"
                >
                    {isVisible ? (
                        <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                        <Eye className="size-4" aria-hidden="true" />
                    )}
                </button>
            </div>
        </FieldShell>
    );
}

export function CheckField({
    id,
    label,
    ...props
}: Omit<ComponentProps<'input'>, 'id' | 'type'> & {
    id: string;
    label: string;
}) {
    return (
        <label
            htmlFor={id}
            className="group inline-flex cursor-pointer items-center gap-2.5 text-sm text-umber"
        >
            <span className="relative grid size-[18px] place-items-center">
                <input
                    {...props}
                    id={id}
                    type="checkbox"
                    className="peer size-full cursor-pointer appearance-none rounded-[4px] border border-espresso/30 bg-paper transition-colors duration-150 checked:border-espresso checked:bg-espresso focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1 focus-visible:outline-none"
                />
                <Check
                    className="pointer-events-none absolute size-3 scale-50 text-paper opacity-0 transition-[transform,opacity] duration-150 ease-out peer-checked:scale-100 peer-checked:opacity-100 motion-reduce:transition-none"
                    strokeWidth={3}
                    aria-hidden="true"
                />
            </span>
            {label}
        </label>
    );
}

export function SelectField({
    id,
    label,
    error,
    options,
    placeholder,
    className,
    ...props
}: Omit<ComponentProps<'select'>, 'id'> & {
    id: string;
    label: string;
    error?: string;
    options: Array<{ value: string; label: string }>;
    placeholder?: string;
}) {
    return (
        <FieldShell id={id} label={label} error={error}>
            <div className="relative">
                <select
                    {...props}
                    id={id}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className={cn(
                        inputClasses(Boolean(error)),
                        'appearance-none pr-10',
                        className,
                    )}
                >
                    {placeholder && (
                        <option value="" disabled>
                            {placeholder}
                        </option>
                    )}
                    {options.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
                <ChevronDown
                    className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-umber/70"
                    aria-hidden="true"
                />
            </div>
        </FieldShell>
    );
}

export function TextAreaField({
    id,
    label,
    error,
    aside,
    className,
    ...props
}: Omit<ComponentProps<'textarea'>, 'id'> & {
    id: string;
    label: string;
    error?: string;
    aside?: ReactNode;
}) {
    return (
        <FieldShell id={id} label={label} error={error} aside={aside}>
            <textarea
                {...props}
                id={id}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                className={cn(
                    inputClasses(Boolean(error)),
                    'h-auto min-h-28 resize-y py-3 leading-relaxed',
                    className,
                )}
            />
        </FieldShell>
    );
}
