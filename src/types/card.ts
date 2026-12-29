export interface Message {
    title: string;
    why?: string;
    before?: string;
    after?: string;
    url?: string;
}

/** The line above the title, and which buttons there are. */
export interface CardState {
    count: string;
    /** What the main button says. Without a text there is no button. */
    eat: string;
    can_copy: boolean;
    can_check: boolean;
    can_hold: boolean;
}

/** What the buttons do. */
export interface Clicks {
    onEat: () => void;
    onCopy: () => void;
    onCheck: () => void;
    onHold: (is_on: boolean) => void;
    onClose: () => void;
}
