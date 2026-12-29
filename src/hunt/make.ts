/**
 * Builds an element. Text always goes in as text, so nothing written on the page can become
 * code here.
 */
export function make<Tag extends keyof HTMLElementTagNameMap>(
    tag: Tag,
    props: Partial<HTMLElementTagNameMap[Tag]> = {},
    ...children: Node[]
) {
    const element = Object.assign(document.createElement(tag), props);
    element.append(...children);
    return element;
}

/** Builds a button that is never a page's "submit". */
export function makeButton(
    text: string,
    class_name: string,
    onClick: (event: MouseEvent) => void,
): HTMLButtonElement {
    return make('button', {
        type: 'button',
        textContent: text,
        className: class_name,
        onclick: onClick,
    });
}
