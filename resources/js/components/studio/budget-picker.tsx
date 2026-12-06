import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

type Option = { value: string; label: string };

/** How many budgets show before "View all". */
export const BUDGET_PREVIEW = 5;

/**
 * The budgets to show: the first few, plus the chosen one if it is further
 * down, or every budget once the customer asked to see them all.
 */
export function visibleBudgets(
    options: Option[],
    selected: string,
    showAll: boolean,
): Option[] {
    if (showAll) {
        return options;
    }

    return options.filter(
        (option, index) => index < BUDGET_PREVIEW || option.value === selected,
    );
}

/**
 * A budget menu listing the first five ranges, with "View all" for the
 * rest. Choosing a budget closes it; "View all" keeps it open.
 */
export default function BudgetPicker({
    id,
    value,
    options,
    onChange,
    placeholder = 'Choose a budget',
    disabled = false,
    invalid = false,
    className,
}: {
    id: string;
    value: string;
    options: Option[];
    onChange: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
    invalid?: boolean;
    className?: string;
}) {
    const [showAll, setShowAll] = useState(false);
    const shown = visibleBudgets(options, value, showAll);
    const chosen = options.find((option) => option.value === value);

    return (
        <DropdownMenu onOpenChange={(open) => !open && setShowAll(false)}>
            <DropdownMenuTrigger
                id={id}
                disabled={disabled}
                aria-invalid={invalid || undefined}
                className={cn(
                    'flex w-full min-w-0 items-center justify-between gap-2 rounded-[6px] border bg-paper text-left text-espresso transition-colors focus:outline-none focus-visible:border-espresso/60 disabled:opacity-60',
                    invalid
                        ? 'border-warning/70'
                        : 'border-hairline hover:border-espresso/30',
                    className,
                )}
                data-test={`${id}-picker`}
            >
                <span className={cn('truncate', !chosen && 'text-umber/60')}>
                    {chosen?.label ?? placeholder}
                </span>
                <ChevronDown
                    className="size-4 shrink-0 text-umber/70"
                    aria-hidden="true"
                />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="max-h-80 min-w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto rounded-[6px] border-hairline bg-paper p-1 text-espresso"
            >
                {shown.map((option) => (
                    <DropdownMenuItem
                        key={option.value}
                        onSelect={() => onChange(option.value)}
                        className="justify-between gap-3 text-sm"
                    >
                        {option.label}
                        {option.value === value && (
                            <Check
                                className="size-4 text-brand"
                                aria-hidden="true"
                            />
                        )}
                    </DropdownMenuItem>
                ))}
                {shown.length < options.length && (
                    <DropdownMenuItem
                        onSelect={(event) => {
                            event.preventDefault();
                            setShowAll(true);
                        }}
                        className="mt-1 justify-center border-t border-hairline text-sm font-medium text-brand"
                        data-test={`${id}-view-all`}
                    >
                        View all
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
