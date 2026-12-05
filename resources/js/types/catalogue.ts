export type Option = {
    value: string;
    label: string;
};

export type Product = {
    id: number;
    name: string;
    brand: string | null;
    description: string | null;
    category: string;
    category_label: string;
    price: number;
    condition: 'new' | 'second_hand';
    condition_label: string;
    is_second_hand: boolean;
    length_m: number;
    width_m: number;
    height_m: number;
    defect_notes: string | null;
    status: 'draft' | 'published';
    is_sample: boolean;
    photo_url: string | null;
    model_url: string | null;
    /** A saved still of the model; listings show it instead of drawing the model. */
    thumbnail_url: string | null;
    model_format: string | null;
    provider_name?: string;
    placements_count?: number;
    updated_at: string | null;
};

export type Footprint = {
    id: number;
    /** Centre of the piece, in metres from the centre of the room. */
    x: number;
    z: number;
    /** Degrees around the vertical axis. */
    rotation: number;
    length: number;
    width: number;
};

export type DesignProject = {
    id: number;
    name: string;
    room_source: 'dimensions' | 'upload';
    room_source_label: string;
    room_model_url: string | null;
    room_length_m: number | null;
    room_width_m: number | null;
    room_height_m: number | null;
    budget: number | null;
    thumbnail_url: string | null;
    status: 'empty' | 'needs_attention' | 'all_fits';
    status_label: string;
    items_count: number;
    total_price: number;
    footprints: Footprint[];
    updated_at: string | null;
};

/** A piece as saved in a project: where it stands and how it is sized. */
export type ProjectItem = {
    id: number;
    product_id: number;
    position_x: number;
    position_y: number;
    position_z: number;
    rotation_y: number;
    scale_x: number;
    scale_y: number;
    scale_z: number;
};
