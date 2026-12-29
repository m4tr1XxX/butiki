declare module '*.webp' {
    const bytes: Uint8Array<ArrayBuffer>;
    export default bytes;
}

declare module '*.css' {
    const text: string;
    export default text;
}
