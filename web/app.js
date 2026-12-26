const $ = (id) => document.getElementById(id);
const lit = (x) =>
  (x < 0 ? "¬" : "") +
  "x" +
  String(Math.abs(x)).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]);
const expr = (l) => l.map(lit).join(" ∨ ") || "□";
const card = (c, k = "") =>
  `<div class="card ${k}"><small>C${c.id}</small><span>${expr(c.l)}</span></div>`;
let consecutiveFolds = 0;
let formula,
  original,
  history,
  view = "graph",
  index,
  page,
  selected,
  scan,
  mode,
  move,
  state,
  zoom = 1;
const limit = () => 1n << BigInt(formula.vars.length);
const stop = () => {
  clearTimeout(scan);
  mode = "";
};
function reset() {
  stop();
  history = [CNF.start(formula)];
  index = 0;
  page = 0n;
  selected = null;
  zoom = 1;
  render();
}
function load() {
  try {
    formula = CNF.parse($("source").value);
  } catch (e) {
    $("error").textContent = e.message;
    return;
  }
  original = $("source").value;
  $("editor").close();
  reset();
}
$("edit").onclick = () => {
  stop();
  render();
  $("error").textContent = "";
  $("source").value = original;
  $("editor").showModal();
};
$("cancel").onclick = () => $("editor").close();
$("form").onsubmit = (e) => {
  e.preventDefault();
  load();
};
$("reset").onclick = reset;
for (const id of ["graph", "truth", "fold"])
  $(id).onclick = () => {
    stop();
    view = id;
    render();
  };
$("expand").onclick = () => {
  $("expand").textContent = document.body.classList.toggle("wide")
    ? "Close"
    : "Expand";
};
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Escape" &&
    !$("editor").open &&
    document.body.classList.contains("wide")
  )
    $("expand").click();
});
function step(m = move) {
  if (view === "truth") {
    index++;
    selected = null;
  } else history.push(CNF.advance(state, m));
  render();
}
$("next").onclick = () => step();
$("prev").onclick = () => {
  if (view === "truth") {
    index--;
    selected = null;
  } else history.pop();
  render();
};
function run() {
  if (!mode) return;
  if (view === "truth") {
    index = formula.clauses.length;
    const end = limit(),
      until = performance.now() + 12;
    do {
      if (selected === end) {
        mode = "";
        selected = null;
        page = 0n;
        render();
        $("position").textContent = "No surviving row";
        return;
      }
      if (CNF.firstFailure(formula, selected) < 0) {
        mode = "";
        page = selected / 256n;
        render();
        return;
      }
      selected++;
    } while (performance.now() < until);
    $("position").textContent = "Checked " + selected;
  } else {
    if (["done", "conflict"].includes(move.type)) {
      stop();
      render();
      return;
    }
    // Interleave decisions with resolution so automatic playback doesn't
    // have to materialize the full closure of a dense formula.
    if (move.type === "fold" && consecutiveFolds >= 8) {
      const c = state.rows.reduce((a, b) => (a.l.length <= b.l.length ? a : b));
      consecutiveFolds = 0;
      step({ type: "choose", x: c.l[0] });
    } else {
      consecutiveFolds = move.type === "fold" ? consecutiveFolds + 1 : 0;
      step();
    }
  }
  scan = setTimeout(run, view === "truth" ? 0 : 110);
}
$("run").onclick = () => {
  if (mode) {
    stop();
    if (view === "truth") selected = null;
    render();
    return;
  }
  consecutiveFolds = 0;
  mode = "running";
  if (view === "truth") {
    selected = 0n;
    index = formula.clauses.length;
  }
  render();
  run();
};
function explanation() {
  const { type, a, b, l, pivot, c, x } = move;
  if (type === "fold")
    return [
      `Resolve C${a.id} and C${b.id} on ${lit(Math.abs(pivot))}`,
      `<div class="flow">${card(a, "blue")} + ${card(b, "green")} → ${card({ id: state.next, l }, "purple")}</div>`,
    ];
  if (type === "skip")
    return [
      "Drop C" + c.id,
      "It is always true or already covered by another clause.",
    ];
  if (type === "force")
    return [
      "Pick " + lit(x),
      `C${c.id} has one literal left. Remove satisfied clauses and cross out ${lit(-x)} elsewhere.`,
    ];
  if (type === "pure")
    return [
      "Pick " + lit(x),
      `Only this sign occurs. Setting it true satisfies every remaining clause containing it.`,
    ];
  if (type === "back")
    return [
      "Backtrack to " + lit(-x),
      `C${c.id} is empty. Restore the last choice and try its opposite.`,
    ];
  if (type === "conflict")
    return [
      "No assignment survives",
      `C${c.id} is empty and no alternatives remain.`,
    ];
  if (type === "done")
    return [
      "Every clause is satisfied",
      state.trail.map(lit).join(" · ") +
        "<br>Any unset variables can take either value.",
    ];
  return [
    "Choose a literal",
    "No new fold or forced value remains. Pick either sign to continue.",
  ];
}
function branch() {
  const vars = [...new Set(state.rows.flatMap((c) => c.l.map(Math.abs)))];
  return `<label>Try <select id="pick">${vars
    .flatMap((v) => [v, -v])
    .map(
      (x) =>
        `<option value="${x}" ${x === move.x ? "selected" : ""}>${lit(x)}</option>`,
    )
    .join("")}</select></label><button id="choose">Pick</button>`;
}
function proof() {
  const [title, text] = explanation();
  $("detail").innerHTML = "<h2>" + title + "</h2>" + text;
  $("values").innerHTML =
    '<small>ASSIGNMENT</small><div class="tokens">' +
    formula.vars
      .map(
        (x) =>
          `<span class="${state.trail.includes(x) ? "green" : state.trail.includes(-x) ? "red" : ""}">${lit(x)} = ${state.trail.includes(x) ? 1 : state.trail.includes(-x) ? 0 : "·"}</span>`,
      )
      .join("") +
    "</div>";
  const color = (c) =>
    move.a === c
      ? "blue"
      : move.b === c
        ? "green"
        : move.c === c
          ? "purple"
          : "";
  $("list").innerHTML =
    state.rows.map((c) => card(c, color(c))).join("") || "No clauses left";
  if (view === "fold") {
    const folds = [];
    for (let i = 1; i < history.length; i++) {
      const s = history[i],
        prev = history[i - 1];
      if (s.next > prev.next) {
        const f = s.derived;
        folds.push(
          `<div class="entry"><small>C${f.a.id} + C${f.b.id} · REMOVE ${lit(Math.abs(f.pivot))}</small>${card(s.rows.at(-1), "purple")}</div>`,
        );
      } else if (s.trail !== prev.trail)
        folds.push(
          '<div class="entry">' +
            (s.stack.length < prev.stack.length ? "Backtrack · " : "Pick ") +
            lit(s.trail.at(-1)) +
            "</div>",
        );
    }
    const rows = state.rows.map((c) => card(c, color(c))).join("");
    $("scene").innerHTML =
      `<div class="folds"><small>ACTIVE CLAUSES</small><div class="grid">${rows || "All cleared"}</div><small>DERIVATIONS · NEWEST FIRST</small>${folds.reverse().join("") || "<p>Each new clause will appear here with its parents.</p>"}</div>`;
  } else {
    $("scene").innerHTML = graphView(state, move);
    const svg = $("scene").querySelector("svg");
    function scale() {
      if (svg) svg.style.width = svg.style.height = zoom * 100 + "%";
    }
    scale();
    for (const b of document.querySelectorAll("[data-zoom]"))
      b.onclick = () => {
        zoom = Math.max(1, Math.min(5, zoom * Number(b.dataset.zoom)));
        scale();
      };
    for (const node of document.querySelectorAll("[data-key]")) {
      if (
        !mode &&
        ["choose", "fold", "pure"].includes(move.type) &&
        Number(node.dataset.key)
      ) {
        node.style.cursor = "pointer";
        node.onclick = () =>
          step({ type: "choose", x: Number(node.dataset.key) });
        node.onkeydown = (e) => {
          if (e.key === "Enter") node.onclick();
        };
      }
      function focus() {
        for (const edge of svg.querySelectorAll("[data-from]"))
          edge.classList.toggle(
            "lit",
            edge.dataset.from === node.dataset.key ||
              edge.dataset.to === node.dataset.key,
          );
        $("hint").textContent = node.getAttribute("aria-label");
      }
      node.onmouseenter = node.onfocus = focus;
      node.onmouseleave = node.onblur = () => {
        for (const edge of svg.querySelectorAll(".lit"))
          edge.classList.remove("lit");
        $("hint").textContent = hint;
      };
    }
  }
  const hint =
    view === "graph"
      ? "∧₂ / ∧₃ · required inputs　 Purple · new"
      : move.type === "fold"
        ? "A parent disappears only if the new clause covers it."
        : "Use Back to revisit earlier clauses.";
  $("legend").innerHTML =
    '<span id="hint">' +
    hint +
    "</span>" +
    (!mode && ["choose", "fold", "pure"].includes(move.type) ? branch() : "");
  if ($("choose"))
    $("choose").onclick = () =>
      step({ type: "choose", x: Number($("pick").value) });
  $("position").textContent = "Step " + history.length;
  $("next").textContent =
    {
      fold: "Combine",
      skip: "Remove",
      force: "Pick",
      pure: "Pick",
      choose: "Continue",
      back: "Backtrack",
    }[move.type] || "Finished";
}
const bits = (n, k) => (k ? n.toString(2).padStart(k, "0") : "");
function truth() {
  const { vars, clauses } = formula,
    n = vars.length,
    done = index === clauses.length;
  const c = clauses[Math.max(0, index - 1)];
  $("list").innerHTML = clauses
    .map((l, i) =>
      card(
        { l, id: i + 1 },
        i === index - 1 ? "blue" : i < index ? "checked" : "",
      ),
    )
    .join("");
  $("values").innerHTML =
    "<small>TABLE SIZE</small><p>" +
    limit().toLocaleString() +
    " assignments</p>";
  $("detail").innerHTML =
    "<h2>" +
    (done
      ? "Surviving assignments"
      : index
        ? "Check C" + index
        : "One square per assignment") +
    "</h2>" +
    (c
      ? `<div class="flow">${card({ id: index || 1, l: c }, "blue")} Fails when ${c.map((x) => lit(Math.abs(x)) + " = " + (x > 0 ? 0 : 1)).join(" · ") || "empty"}</div>`
      : "No constraints");
  const k = Math.min(8, n),
    w = Math.ceil(k / 2),
    cols = 2 ** w,
    rows = 2 ** (k - w);
  let html = '<div class="matrix" style="--cols:' + cols + '"><span></span>';
  for (let i = 0; i < cols; i++) html += "<span>" + bits(i, w) + "</span>";
  let left = 0,
    removed = 0;
  for (let j = 0; j < rows; j++) {
    html += "<span>" + bits(j, k - w) + "</span>";
    for (let i = 0; i < cols; i++) {
      const mask = page * 256n + BigInt(j * cols + i);
      const failed = CNF.firstFailure(formula, mask, index);
      if (failed < 0) left++;
      else if (failed === index - 1) removed++;
      const status =
        failed < 0
          ? done
            ? "solution"
            : "possible"
          : failed === index - 1
            ? "removed"
            : "excluded";
      html += `<button class="${status}" data-mask="${mask}" aria-label="${bits(mask, n)} ${status}" aria-pressed="${selected === mask}"></button>`;
    }
  }
  const range = (a) =>
    a.length
      ? a.length === 1
        ? lit(a[0])
        : lit(a[0]) + "–" + lit(a.at(-1))
      : "—";
  const prefix =
    n > 8
      ? "Fixed " +
        range(vars.slice(0, n - k)) +
        " = " +
        bits(page, n - k) +
        " · "
      : "";
  $("scene").innerHTML =
    `<div class="table"><p>${prefix}Rows &nbsp; ${range(vars.slice(n - k, n - w))}　 Columns &nbsp; ${range(vars.slice(n - w))}</p>${html}</div><p id="inspect"></p></div>`;
  const inspect = (mask) => {
    const fail = CNF.firstFailure(formula, mask, index);
    $("inspect").textContent =
      vars.map((v, i) => lit(v) + "=" + bits(mask, n)[i]).join("  ") +
      " · " +
      (fail < 0 ? (done ? "Solution" : "Possible") : "Fails C" + (fail + 1));
  };
  if (selected !== null && !mode) inspect(selected);
  else $("inspect").textContent = "Select a square to inspect its assignment.";
  for (const b of document.querySelectorAll("[data-mask]")) {
    b.onmouseenter = b.onfocus = () => inspect(BigInt(b.dataset.mask));
    b.onclick = () => {
      selected = BigInt(b.dataset.mask);
      truth();
    };
  }
  $("legend").innerHTML =
    `<span>${left + removed} − ${removed} = ${left} ${done ? "valid" : "possible"} on page · <b class="red">Removed</b> · <b class="green">Solution</b></span>` +
    (n > 8
      ? `<button id="pagePrev" ${page === 0n ? "disabled" : ""}>‹</button>Page ${page + 1n}<button id="pageNext" ${(page + 1n) * 256n >= limit() ? "disabled" : ""}>›</button>`
      : "");
  if (n > 8)
    for (const inc of [-1n, 1n])
      $(inc < 0 ? "pagePrev" : "pageNext").onclick = () => {
        page += inc;
        selected = null;
        truth();
      };
  $("position").textContent = index + " / " + clauses.length;
  $("next").textContent = "Check clause";
}
function render() {
  $("scene").inert = !!mode;
  $("legend").inert = !!mode;
  state = history.at(-1);
  move = view === "truth" ? null : CNF.action(state);
  $("summary").textContent = formula.vars.length + " variables";
  for (const id of ["graph", "truth", "fold"])
    $(id).setAttribute("aria-pressed", view === id);
  if (view === "truth") truth();
  else proof();
  const focus = $("list").querySelector(".blue,.purple");
  if (focus)
    $("list").scrollTop = Math.max(
      0,
      focus.offsetTop - $("list").offsetTop - 12,
    );
  const done =
    view === "truth"
      ? index === formula.clauses.length
      : ["done", "conflict"].includes(move.type);
  $("prev").disabled =
    !!mode || (view === "truth" ? !index : history.length === 1);
  $("next").disabled = !!mode || done;
  $("run").disabled = !mode && done && view !== "truth";
  $("run").textContent = mode
    ? "Stop"
    : view === "truth"
      ? "Find solution"
      : "Solve";
}
load();
