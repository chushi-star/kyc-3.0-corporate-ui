/** 提示里只称呼名(demo 的 `p.name.split(' ')[0]`) */
export const firstName = (name: string | undefined) => (name ?? '').split(' ')[0];
