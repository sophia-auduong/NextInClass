/** Live labels name the exact route; readers only need "IV", "Injection" and so on. */
export const plain = (s: string | null) => s && [...new Set(s.split(/, | or /).map((x) => /^(into a vein|infusion|iv)$/i.test(x) ? "IV" : /^injection( (under the skin|into a muscle))?$/i.test(x) ? "Injection" : x))].join(" or ");
