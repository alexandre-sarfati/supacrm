// Marks an answer by code: no model judges another. Every event carries a number nobody else has.
//   right   everything expected is in the answer, and nothing of the other person's is given alone
//   mixed   the answer gives the namesake's fact in place of the right one
//   wrong   anything else, "I do not know" included
export function mark(q, answer) {
  const flat = answer.replace(/(\d)[,\s\u202f\u00a0](?=\d{3}\b)/g, "$1");
  const has = (w) => (/^\d+$/.test(w) ? new RegExp(`(?<!\\d)${w}(?!\\d)`).test(flat) : flat.toLowerCase().includes(w.toLowerCase()));
  if (q.want.every(has)) return "right";
  return q.never.some(has) ? "mixed" : "wrong";
}
