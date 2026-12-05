/**
 * Dummy data and display helpers for the Budget Panel preview.
 *
 * The real budget engine (M5) will replace `sampleProject`, `summarise` and
 * `applyPlan`; the panel only reads the shapes below.
 */

export type Priority = 'locked' | 'essential' | 'flexible' | 'optional';

/** Where a price comes from: a supplier quote, an estimate, or nothing yet. */
export type PriceSource = 'supplier' | 'estimated' | 'unknown';

export type CategoryId =
    | 'stage'
    | 'sound'
    | 'lighting'
    | 'decoration'
    | 'other';

export type BudgetItem = {
    id: string;
    name: string;
    category: CategoryId;
    /** Ringgit; null when the cost is unknown. */
    price: number | null;
    source: PriceSource;
    priority: Priority;
    /** The object in the 3D scene this item belongs to, if any. */
    sceneId?: string;
};

export type PlanStep = {
    itemId: string;
    action: 'Rent' | 'Swap' | 'Reuse' | 'Remove';
    name: string;
    price: number;
    note: string;
};

export type BudgetProject = {
    name: string;
    budget: number;
    items: BudgetItem[];
    plan: PlanStep[];
};

export const categories: Record<CategoryId, string> = {
    stage: 'Stage & backdrop',
    sound: 'Sound system',
    lighting: 'Lighting',
    decoration: 'Decoration',
    other: 'Other',
};

export const sampleProject: BudgetProject = {
    name: 'Graduation ceremony',
    budget: 3500,
    items: [
        {
            id: 'stage',
            name: 'Stage platform 5 × 2 m',
            category: 'stage',
            price: 900,
            source: 'supplier',
            priority: 'locked',
            sceneId: 'stage',
        },
        {
            id: 'backdrop',
            name: 'Printed backdrop',
            category: 'stage',
            price: 600,
            source: 'estimated',
            priority: 'locked',
            sceneId: 'backdrop',
        },
        {
            id: 'speakers',
            name: 'PA speakers, pair',
            category: 'sound',
            price: 850,
            source: 'supplier',
            priority: 'essential',
            sceneId: 'speakers',
        },
        {
            id: 'mics',
            name: 'Wireless microphones × 2',
            category: 'sound',
            price: 350,
            source: 'estimated',
            priority: 'essential',
            sceneId: 'mics',
        },
        {
            id: 'lights',
            name: 'LED stage lights × 4',
            category: 'lighting',
            price: 800,
            source: 'supplier',
            priority: 'flexible',
            sceneId: 'lights',
        },
        {
            id: 'flowers',
            name: 'Flower arrangements',
            category: 'decoration',
            price: 380,
            source: 'supplier',
            priority: 'flexible',
            sceneId: 'flowers',
        },
        {
            id: 'arch',
            name: 'Balloon arch',
            category: 'decoration',
            price: 120,
            source: 'estimated',
            priority: 'optional',
            sceneId: 'arch',
        },
        {
            id: 'cleaning',
            name: 'Venue cleaning',
            category: 'other',
            price: null,
            source: 'unknown',
            priority: 'optional',
        },
    ],
    plan: [
        {
            itemId: 'lights',
            action: 'Rent',
            name: 'LED stage lights × 4, rented',
            price: 300,
            note: 'Same function for a one-day event, if compatible rental lights are available.',
        },
    ],
};

export type CategoryTotal = {
    id: CategoryId;
    label: string;
    total: number;
    priority: Priority;
};

export type BudgetSummary = {
    total: number;
    budget: number;
    /** Budget minus total; negative when over. */
    variance: number;
    isOver: boolean;
    unknownCount: number;
    estimatedCount: number;
    categories: CategoryTotal[];
};

const priorityRank: Record<Priority, number> = {
    locked: 0,
    essential: 1,
    flexible: 2,
    optional: 3,
};

export function summarise(project: BudgetProject): BudgetSummary {
    const total = project.items.reduce(
        (sum, item) => sum + (item.price ?? 0),
        0,
    );
    const byCategory = new Map<CategoryId, CategoryTotal>();

    for (const item of project.items) {
        if (item.price === null) {
            continue;
        }

        const current = byCategory.get(item.category) ?? {
            id: item.category,
            label: categories[item.category],
            total: 0,
            priority: item.priority,
        };

        current.total += item.price;

        if (priorityRank[item.priority] < priorityRank[current.priority]) {
            current.priority = item.priority;
        }

        byCategory.set(item.category, current);
    }

    return {
        total,
        budget: project.budget,
        variance: project.budget - total,
        isOver: total > project.budget,
        unknownCount: project.items.filter((item) => item.source === 'unknown')
            .length,
        estimatedCount: project.items.filter(
            (item) => item.source === 'estimated',
        ).length,
        categories: [...byCategory.values()].sort((a, b) => b.total - a.total),
    };
}

/** The project after the plan's steps replace their items. */
export function applyPlan(project: BudgetProject): BudgetProject {
    return {
        ...project,
        items: project.items.map((item) => {
            const step = project.plan.find((each) => each.itemId === item.id);

            return step
                ? {
                      ...item,
                      name: step.name,
                      price: step.price,
                      source: 'supplier',
                  }
                : item;
        }),
        plan: [],
    };
}

export type PlanResult = {
    savings: number;
    total: number;
    /** Share of categories left untouched by the plan, 0–1. */
    designKept: number;
    categoriesKept: number;
    categoryCount: number;
};

export function planResult(project: BudgetProject): PlanResult {
    const before = summarise(project);
    const after = summarise(applyPlan(project));
    const changed = new Set(
        project.plan
            .map((step) =>
                project.items.find((item) => item.id === step.itemId),
            )
            .map((item) => item?.category),
    );
    const categoryCount = before.categories.length;
    const categoriesKept = categoryCount - changed.size;

    return {
        savings: before.total - after.total,
        total: after.total,
        designKept: categoryCount ? categoriesKept / categoryCount : 1,
        categoriesKept,
        categoryCount,
    };
}

export const ringgit = (amount: number): string =>
    `RM ${Math.round(amount).toLocaleString('en-MY')}`;
