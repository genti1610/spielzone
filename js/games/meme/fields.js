// Caption Clash: kinds of text fields. x, y, w, h describe the box in picture units (800 x 600).
export const cap = (x, y, w, h) => ({ s: 'cap', x, y, w, h });
/** Speech bubble; its tail points at tx, ty. */
export const say = (x, y, w, h, tx, ty) => ({ s: 'say', x, y, w, h, tx, ty });
/** Paper label, slightly turned. */
export const tag = (x, y, w, h, r = 0) => ({ s: 'tag', x, y, w, h, r });
export const TOP = cap(30, 14, 740, 104);
export const BOTTOM = cap(30, 482, 740, 104);
