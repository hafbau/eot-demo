export type DateProps<T> = {
    [K in keyof T]: T[K] extends Date ? K : never;
}[keyof T];

export type Change<T> = {[k in keyof T]?: {old: T[k], new: T[k]}};
