import { Link } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'dark' | 'outline' | 'light' | 'quiet';
type Scale = 'md' | 'lg';

const variants: Record<Variant, string> = {
    primary: 'bg-brand text-white hover:bg-brand-strong',
    dark: 'bg-espresso text-paper hover:bg-umber',
    outline:
        'text-espresso ring-1 ring-espresso/25 ring-inset hover:bg-espresso hover:text-paper',
    light: 'bg-paper text-espresso hover:bg-white',
    quiet: 'text-espresso hover:bg-espresso/[0.06]',
};

const sizes: Record<Scale, string> = {
    md: 'h-11 px-5 text-sm',
    lg: 'h-13 px-7 text-[15px]',
};

/**
 * Shared button look. The press dips and springs back on release; reduced
 * motion keeps only the colour change.
 */
export function buttonClasses(
    variant: Variant = 'primary',
    scale: Scale = 'md',
    className?: string,
): string {
    return cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-[6px] font-medium whitespace-nowrap select-none',
        'transition-[transform,background-color,color,box-shadow] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.97] active:duration-100',
        'focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas focus-visible:outline-none',
        'disabled:pointer-events-none disabled:opacity-60',
        'motion-reduce:transition-colors motion-reduce:active:scale-100',
        variants[variant],
        sizes[scale],
        className,
    );
}

type ButtonProps = ComponentProps<'button'> & {
    variant?: Variant;
    scale?: Scale;
    isLoading?: boolean;
    loadingLabel?: string;
};

export function SiteButton({
    variant,
    scale,
    isLoading = false,
    loadingLabel,
    className,
    children,
    disabled,
    ...props
}: ButtonProps) {
    return (
        <button
            {...props}
            disabled={disabled || isLoading}
            aria-busy={isLoading || undefined}
            className={buttonClasses(variant, scale, className)}
        >
            {isLoading && (
                <LoaderCircle
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                />
            )}
            {isLoading && loadingLabel ? loadingLabel : children}
        </button>
    );
}

type LinkProps = InertiaLinkProps & {
    variant?: Variant;
    scale?: Scale;
};

export function SiteLink({ variant, scale, className, ...props }: LinkProps) {
    return (
        <Link
            {...props}
            className={buttonClasses(variant, scale, className as string)}
        />
    );
}
