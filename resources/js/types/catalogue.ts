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
    condition: "new" | "second_hand";
    condition_label: string;
    is_second_hand: boolean;
    length_m: number;
    width_m: number;
    height_m: number;
    defect_notes: string | null;
    status: "draft" | "published";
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

/** A window or door, centred `offset` metres along its wall (x for back/front, z for left/right). */
export type RoomOpening = {
    type: "window" | "door";
    wall: "back" | "front" | "left" | "right";
    offset: number;
    width: number;
    height: number;
    /** Height of the lower edge above the floor; 0 for doors. */
    bottom: number;
};

/** A room's shape: rows of half-metre squares, '#' floor and '.' none; row 0 is the back wall. */
export type FloorPlan = {
    cell: number;
    rows: string[];
};

/**
 * A painted band across a wall. Its centre line passes through the point
 * `offset` metres along the wall (as for openings) and `height` metres up,
 * at `angle` degrees: 0 is level, 90 upright, positive rises towards +x
 * (back and front walls) or +z (left and right walls).
 */
export type WallStripe = {
    wall: RoomOpening["wall"];
    colour: string;
    offset: number;
    height: number;
    angle: number;
    thickness: number;
};

export type RoomStyle = {
    /** The main wall colour; also used for a wall without its own colour. */
    wall_colour: string;
    /** Each wall's own colour; rooms made before walls had their own colour do not have it. */
    wall_colours?: Record<RoomOpening["wall"], string>;
    /** Stripes painted across the walls; older rooms do not have them. */
    wall_stripes?: WallStripe[];
    floor: "light_wood" | "dark_wood" | "tile" | "concrete" | "carpet";
    openings: RoomOpening[];
};

export type DesignProject = {
    id: number;
    name: string;
    room_source: "dimensions" | "upload" | "photo";
    room_source_label: string;
    room_model_url: string | null;
    room_length_m: number | null;
    room_width_m: number | null;
    room_height_m: number | null;
    /** How a room built from a photo looks; null for other rooms. */
    room_style: RoomStyle | null;
    /** The room's shape as half-metre floor squares; null for a plain rectangle. */
    floor_plan: FloorPlan | null;
    room_photo_url: string | null;
    budget: number | null;
    /** The budget range picked from the list, such as `1000_3000`; null when none was picked. */
    budget_range: string | null;
    budget_range_label: string | null;
    /** The most the range allows, or null for "RM5,000+" and "No Limit". */
    budget_limit: number | null;
    thumbnail_url: string | null;
    status: "empty" | "needs_attention" | "all_fits";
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
