// One shared vertex per signed literal and one gate per distinct input set.
function graphView(s, m) {
  const colors = ["#b0bfd3", "#215aca", "#008668", "#803eca", "#cf4a51"];
  const preview = m.type === "fold" ? { id: s.next, l: m.l } : null;
  const rows = preview ? [...s.rows, preview] : s.rows;
  // Show only the clause that actually fired when a unit follows a pick.
  const evidence =
    m.type === "force" ? s.evidence?.find((c) => c.id === m.c.id) : null;
  const vars = [
    ...new Set([
      ...rows.flatMap((c) => c.l.map(Math.abs)),
      ...(evidence?.l || []).map(Math.abs),
    ]),
  ].sort((a, b) => a - b);
  if (!vars.length)
    return (
      '<div class="empty">' +
      (s.rows.length ? "□ &nbsp; Empty clause" : "All clauses satisfied") +
      "</div>"
    );
  const gates = new Map(),
    arrows = new Map(),
    active = new Map();
  function add(from, to, color, id) {
    const key = from + "/" + to;
    if (!arrows.has(key) || color) arrows.set(key, { from, to, color, id });
    if (color) {
      active.set(from, color);
      active.set(to, color);
    }
  }
  for (const c of evidence ? [...rows, evidence] : rows)
    for (const { inputs, to, id } of CNF.edges(c)) {
      if (c === evidence && to !== m.x) continue;
      let color = 0;
      if (c === preview) color = 3;
      else if (c === m.a && to === m.pivot) color = 1;
      else if (c === m.b && to === -m.pivot) color = 2;
      else if (c === evidence) color = 2;
      if (!inputs.length) {
        active.set(to, 2);
        continue;
      }
      if (inputs.length === 1) {
        add(inputs[0], to, color, id);
        continue;
      }
      const key = "g" + inputs.join(",");
      if (!gates.has(key)) gates.set(key, inputs);
      for (const x of inputs) add(x, key, color, id);
      add(key, to, color, id);
    }
  const R = Math.max(186, vars.length * 22, Math.sqrt(gates.size) * 43 + 52);
  const size = 2 * R + 80,
    mid = size / 2,
    points = new Map();
  const polar = (r, a) => [mid + r * Math.cos(a), mid + r * Math.sin(a)];
  vars
    .flatMap((x) => [x, -x])
    .forEach((x, i) =>
      points.set(x, polar(R, (Math.PI * i) / vars.length - Math.PI / 2)),
    );
  // Spread gates across the disk, preferring positions near their inputs.
  const slots = [];
  for (let r = 0; r < R - 52; r += 60) {
    const n = Math.max(1, Math.floor((2 * Math.PI * r) / 60));
    for (let i = 0; i < n; i++)
      slots.push(polar(r, (2 * Math.PI * i) / n + r * 0.02));
  }
  for (const [key, inputs] of gates) {
    let best = Infinity,
      index = 0;
    slots.forEach(([x, y], i) => {
      let d = 0;
      for (const v of inputs) {
        const [u, w] = points.get(v);
        d += Math.hypot(x - u, y - w);
      }
      if (d < best) {
        index = i;
        best = d;
      }
    });
    points.set(key, slots.splice(index, 1)[0]);
  }
  const radius = (k) => (gates.has(k) ? 18 : 24);
  function line({ from, to, color, id }) {
    const [x, y] = points.get(from),
      [u, v] = points.get(to);
    const angle = Math.atan2(v - y, u - x),
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    // Route around literal and gate circles, as in the portfolio demo.
    const distance = Math.hypot(u - x, v - y);
    let bend = 0,
      best = Infinity;
    const reverse = arrows.has(to + "/" + from);
    const offsets =
      points.size > 180
        ? [reverse ? 28 : 0]
        : reverse
          ? [28, 52, 76, 104]
          : [0, 26, -26, 50, -50, 80, -80, 116, -116];
    for (const offset of offsets) {
      let cost = Math.abs(offset) * 0.04;
      if (points.size <= 180)
        for (const [k, [a, b]] of points) {
          if (k === from || k === to) continue;
          const t = ((a - x) * dx + (b - y) * dy) / distance;
          if (t <= 0 || t >= 1) continue;
          const gap = Math.abs(
            (b - y) * dx - (a - x) * dy - 2 * t * (1 - t) * offset,
          );
          cost += Math.max(0, radius(k) + 5 - gap);
        }
      if (cost < best) {
        bend = offset;
        best = cost;
      }
      if (!cost) break;
    }
    const cx = (x + u) / 2 - dy * bend,
      cy = (y + v) / 2 + dx * bend;
    const start = (radius(from) + 1) / Math.hypot(cx - x, cy - y);
    const end = (radius(to) + 3) / Math.hypot(cx - u, cy - v);
    return `<path data-from="${from}" data-to="${to}" d="M${x + (cx - x) * start} ${y + (cy - y) * start} Q${cx} ${cy} ${u + (cx - u) * end} ${v + (cy - v) * end}" stroke="${colors[color]}" opacity="${color ? 1 : 0.64}" stroke-width="${color ? 2.6 : 1.45}" fill="none" marker-end="url(#arrow${color})"><title>C${id}</title></path>`;
  }
  const markers = colors
    .map(
      (c, i) =>
        `<marker id="arrow${i}" markerWidth="8" markerHeight="8" refX="7" refY="4" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${c}"/></marker>`,
    )
    .join("");
  let nodes = "";
  for (const [k, [x, y]] of points) {
    const inputs = gates.get(k),
      color =
        colors[active.get(k)] ||
        (inputs
          ? ["", "", "#4d7799", "#9c5a15", "#7761b4"][inputs.length] ||
            "#ae456a"
          : "#29456e");
    const hint = inputs
      ? inputs.map(lit).join(" ∧ ") +
        " → " +
        [...arrows.values()]
          .filter((e) => e.from === k)
          .map((e) => lit(e.to))
          .join(", ")
      : lit(k);
    const label = inputs ? "∧" + inputs.length : lit(k);
    nodes += `<g transform="translate(${x} ${y})" data-key="${k}" tabindex="0" aria-label="${hint}"><title>${hint}</title><circle r="${radius(k)}" fill="${active.has(k) ? color : inputs ? "#eff4ff" : "white"}" stroke="${color}" stroke-width="1.8"/><text text-anchor="middle" y="1" dominant-baseline="middle" font-size="${Math.min(inputs ? 15 : 20, 66 / label.length)}" fill="${active.has(k) ? "white" : color}">${label}</text></g>`;
  }
  return `<div class="canvas"><svg viewBox="0 0 ${size} ${size}" style="min-width:${Math.max(335, size * 0.72)}px;min-height:${Math.max(335, size * 0.72)}px"><defs>${markers}</defs>${[
    ...arrows.values(),
  ]
    .sort((a, b) => a.color - b.color)
    .map(line)
    .join(
      "",
    )}${nodes}</svg></div><div class="zoom"><button data-zoom="1.25">+</button><button data-zoom="0.8">−</button></div>`;
}
