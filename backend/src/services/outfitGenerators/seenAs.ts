/** How to find an idea that several pieces can show, in the words of the AI. */
export const BACK_TO_FRONT = /back[- ]to[- ]front|backwards?\b/i;
export const OVERSKIRT = /overskirt|\btied?\b.*(sleeves.*\b(waist|hips)\b|\b(waist|hips)\b.*sleeves)/i;
export const OVER_A_SHIRT = /over .*(\bshirt|button[- ]up).*(collar|visible|show)|\bcollar\b.*show/i;
export const STRAPLESS = /strapless dress|\bbust\b|\bpull\w*\b.*\bup\b.*strapless/i;
export const AS_A_HOOD = /\b(like|as) an? hood\b/i;
export const AS_A_SKIRT = /\bbutton\w*\b.*around (the|your) hips|\bas an? skirt\b/i;
export const ONE_ARM = /\b(only|just) one arm\b|\bone arm (in|out|through)\b/i;
