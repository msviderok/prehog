// Decimal arithmetic only. Bound both source length and recursion.
export function arithmetic(source: string): number | undefined {
  if (source.length > 96) return;
  let i = 0;
  function peek() {
    while (/\s/.test(source[i] ?? "")) i++;
    return source[i];
  }
  function expression(depth = 0, min = 0): number {
    if (depth > 16) return NaN;
    const token = peek();
    let value: number;
    if (token === "(") {
      i++;
      value = expression(depth + 1);
      if (peek() !== ")") return NaN;
      i++;
    } else if (token === "-" || token === "+") {
      i++;
      value = (token === "-" ? -1 : 1) * expression(depth + 1, 3);
    } else {
      const literal = /^(?:\d+\.?\d*|\.\d+)/.exec(source.slice(i))?.[0];
      if (!literal) return NaN;
      i += literal.length;
      value = Number(literal);
    }
    while (Number.isFinite(value)) {
      const op = peek();
      const priority = op === "+" || op === "-" ? 1 : op === "*" || op === "/" ? 2 : 0;
      if (priority <= min) break;
      i++;
      const rhs = expression(depth + 1, priority);
      if (!Number.isFinite(rhs)) return NaN;
      value =
        op === "+"
          ? value + rhs
          : op === "-"
            ? value - rhs
            : op === "*"
              ? value * rhs
              : value / rhs;
    }
    return value;
  }
  const value = expression();
  return i === source.length && Number.isFinite(value) ? value : undefined;
}
