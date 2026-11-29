(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // Show a message under a game. Transient ones clear themselves.
  function say(el, text, ms = 0) {
    el.textContent = text;
    clearTimeout(el._t);
    if (ms) el._t = setTimeout(() => (el.textContent = ""), ms);
  }

  // Which game physical-keyboard typing goes to (the crossword uses its own input).
  let activeGame = null;
  document.querySelectorAll("[data-game]").forEach((sec) => {
    sec.addEventListener("pointerdown", () => (activeGame = sec.dataset.game));
    sec.addEventListener("focusin", () => (activeGame = sec.dataset.game));
  });

  /* ==================================================================
     CROSSWORD
  ================================================================== */
  const CROSSWORD = {
    cols: 22,
    rows: 10,
    words: [
      { n: 3,  dir: "across", r: 1, c: 0,  answer: "SPICEBOMB",     clue: "if i ask you what cologne youre wearing its probably this one" },
      { n: 4,  dir: "across", r: 1, c: 15, answer: "MINTISH",       clue: "the cafe with the most banger halloumi sandwich oat" },
      { n: 7,  dir: "across", r: 4, c: 6,  answer: "LAKETWENTYTWO", clue: "i hate hiking" },
      { n: 10, dir: "across", r: 7, c: 8,  answer: "BLUEBERRY",     clue: "they put WHAT in goat cheese???" },
      { n: 1,  dir: "down",   r: 0, c: 6,  answer: "NOODLE",        clue: "hmm if i get a rice dish you can get a ____ dish so we can share" },
      { n: 2,  dir: "down",   r: 0, c: 16, answer: "NIGHTSKY",      clue: "nityas fav color is blue like this" },
      { n: 5,  dir: "down",   r: 2, c: 9,  answer: "ICE",           clue: "adi’s fav color is blue like this" },
      { n: 6,  dir: "down",   r: 2, c: 12, answer: "ODE",           clue: "evil library" },
      { n: 8,  dir: "down",   r: 6, c: 11, answer: "RED",           clue: "our not so couples couples costume commonality" },
      { n: 9,  dir: "down",   r: 6, c: 13, answer: "BEAR",          clue: "adi spirit animal (one of)" },
    ],
  };

  (function crossword() {
    const { cols, rows, words } = CROSSWORD;
    const gridEl = $("#xw-grid");
    const input = $("#xw-input");
    const clueBar = $("#xw-clue-bar");
    const msg = $("#xw-msg");
    const key = (r, c) => r * cols + c;
    const cells = new Map(); // key -> { r, c, answer, entry, words: {across, down}, el }

    // lay the words into the grid
    words.forEach((w, wi) => {
      w.cells = [];
      for (let i = 0; i < w.answer.length; i++) {
        const r = w.dir === "down" ? w.r + i : w.r;
        const c = w.dir === "across" ? w.c + i : w.c;
        const k = key(r, c);
        const cell = cells.get(k) || { r, c, answer: w.answer[i], entry: "", words: {} };
        if (cell.answer !== w.answer[i]) console.warn(`Crossword clash at row ${r}, col ${c}`);
        cell.words[w.dir] = wi;
        cells.set(k, cell);
        w.cells.push(k);
      }
    });

    // build the grid
    gridEl.style.setProperty("--cols", cols);
    let order = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const div = document.createElement("div");
        div.className = "xw-cell";
        const cell = cells.get(key(r, c));
        if (cell) {
          div.classList.add("on");
          div.style.setProperty("--i", order++);
          const starts = words.find((w) => w.r === r && w.c === c);
          div.innerHTML = (starts ? `<span class="num">${starts.n}</span>` : "") + `<span class="ch"></span>`;
          div.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            select(r, c, true);
          });
          cell.el = div;
        }
        gridEl.appendChild(div);
      }
    }

    // clue lists
    const clueItems = new Map();
    for (const dir of ["across", "down"]) {
      const ol = $(`#xw-${dir}`);
      words.forEach((w, wi) => {
        if (w.dir !== dir) return;
        const li = document.createElement("li");
        li.innerHTML = `<span class="n">${w.n}.</span><span>${w.clue}</span>`;
        li.addEventListener("click", () => {
          dirNow = w.dir;
          const firstEmpty = w.cells.find((k) => !cells.get(k).entry) ?? w.cells[0];
          const cell = cells.get(firstEmpty);
          select(cell.r, cell.c, false);
        });
        ol.appendChild(li);
        clueItems.set(wi, li);
      });
    }

    let sel = null;      // key of the selected cell
    let dirNow = "across";
    let solved = false;

    function focusInput() {
      input.focus({ preventScroll: true });
    }

    function select(r, c, fromTap) {
      const k = key(r, c);
      const cell = cells.get(k);
      if (!cell) return;
      if (fromTap && sel === k && cell.words.across != null && cell.words.down != null) {
        dirNow = dirNow === "across" ? "down" : "across";
      }
      if (cell.words[dirNow] == null) dirNow = dirNow === "across" ? "down" : "across";
      sel = k;
      paint();
      focusInput();
    }

    const currentWord = () => (sel == null ? null : words[cells.get(sel).words[dirNow]]);

    function paint() {
      const w = currentWord();
      const inWord = new Set(w ? w.cells : []);
      cells.forEach((cell, k) => {
        cell.el.classList.toggle("word", inWord.has(k));
        cell.el.classList.toggle("active", k === sel);
        cell.el.querySelector(".ch").textContent = cell.entry;
      });
      clueItems.forEach((li, wi) => {
        li.classList.toggle("current", w === words[wi]);
        li.classList.toggle("done", words[wi].cells.every((k) => cells.get(k).entry));
      });
      if (w) clueBar.innerHTML = `<b>${w.n} ${w.dir.toUpperCase()}</b>${w.clue}`;
      // on phones the grid scrolls sideways: keep the selected square in view
      if (sel != null) {
        const scroller = gridEl.parentElement;
        const el = cells.get(sel).el;
        const left = el.offsetLeft, right = left + el.offsetWidth;
        if (left < scroller.scrollLeft + 8) scroller.scrollLeft = left - 40;
        else if (right > scroller.scrollLeft + scroller.clientWidth - 8) scroller.scrollLeft = right - scroller.clientWidth + 40;
      }
    }

    function step(delta) {
      const w = currentWord();
      if (!w) return;
      const i = w.cells.indexOf(sel) + delta;
      if (i >= 0 && i < w.cells.length) sel = w.cells[i];
    }

    function typeLetter(ch) {
      if (sel == null || solved) return;
      const cell = cells.get(sel);
      cell.entry = ch.toUpperCase();
      cell.el.classList.remove("wrong", "revealed");
      step(1);
      paint();
      checkDone();
    }

    function backspace() {
      if (sel == null || solved) return;
      const cell = cells.get(sel);
      if (cell.entry) cell.entry = "";
      else {
        step(-1);
        cells.get(sel).entry = "";
      }
      cells.get(sel).el.classList.remove("wrong", "revealed");
      paint();
    }

    function move(dr, dc) {
      if (sel == null) return;
      const newDir = dc ? "across" : "down";
      const { r, c } = cells.get(sel);
      for (let i = 1; i < Math.max(rows, cols); i++) {
        const nr = r + dr * i, nc = c + dc * i;
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) break;
        const cell = cells.get(key(nr, nc));
        if (cell) {
          sel = key(nr, nc);
          if (cell.words[newDir] != null) dirNow = newDir;
          else if (cell.words[dirNow] == null) dirNow = newDir === "across" ? "down" : "across";
          return paint();
        }
      }
      // couldn't move: at least switch direction if possible
      if (cells.get(sel).words[newDir] != null) { dirNow = newDir; paint(); }
    }

    function jumpWord(delta) {
      const w = currentWord();
      const i = w ? words.indexOf(w) : -1;
      const next = words[(i + delta + words.length) % words.length];
      dirNow = next.dir;
      const first = next.cells.find((k) => !cells.get(k).entry) ?? next.cells[0];
      sel = first;
      paint();
    }

    input.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (/^[a-z]$/i.test(k)) { e.preventDefault(); typeLetter(k); }
      else if (k === "Backspace" || k === "Delete") { e.preventDefault(); backspace(); }
      else if (k === "ArrowLeft") { e.preventDefault(); move(0, -1); }
      else if (k === "ArrowRight") { e.preventDefault(); move(0, 1); }
      else if (k === "ArrowUp") { e.preventDefault(); move(-1, 0); }
      else if (k === "ArrowDown") { e.preventDefault(); move(1, 0); }
      else if (k === "Tab" || k === "Enter") { e.preventDefault(); jumpWord(e.shiftKey ? -1 : 1); }
      else if (k === " ") { e.preventDefault(); if (sel != null) select(cells.get(sel).r, cells.get(sel).c, true); }
    });
    // phones with on-screen keyboards send text through `input` instead of keydown
    input.addEventListener("input", () => {
      const letters = input.value.replace(/[^a-z]/gi, "");
      input.value = "";
      for (const ch of letters) typeLetter(ch);
    });

    function checkDone() {
      const all = [...cells.values()];
      if (!all.every((c) => c.entry)) return;
      if (all.every((c) => c.entry === c.answer)) {
        solved = true;
        sel = null;
        paint();
        clueBar.innerHTML = "<b>SOLVED</b>every last square ♥";
        gridEl.classList.add("solved");
        say(msg, "You did it! Happy meowniversary ♥");
        input.blur();
      } else {
        say(msg, "So close! Something isn't quite right. Try Check.", 3500);
      }
    }

    $("#xw-check").addEventListener("click", () => {
      let wrong = 0, empty = 0;
      cells.forEach((cell) => {
        const bad = cell.entry && cell.entry !== cell.answer;
        cell.el.classList.toggle("wrong", !!bad);
        if (bad) wrong++;
        if (!cell.entry) empty++;
      });
      if (wrong) say(msg, `${wrong} square${wrong > 1 ? "s" : ""} ${wrong > 1 ? "aren't" : "isn't"} right yet`, 3000);
      else if (empty) say(msg, "Everything so far is right!", 3000);
      if (sel != null) focusInput();
    });

    $("#xw-reveal").addEventListener("click", () => {
      const w = currentWord();
      if (!w) return say(msg, "Pick a clue first, then reveal it", 2500);
      w.cells.forEach((k) => {
        const cell = cells.get(k);
        if (cell.entry !== cell.answer) {
          cell.entry = cell.answer;
          cell.el.classList.remove("wrong");
          cell.el.classList.add("revealed");
        }
      });
      paint();
      checkDone();
    });

    $("#xw-clear").addEventListener("click", () => {
      cells.forEach((cell) => { cell.entry = ""; cell.el.classList.remove("wrong", "revealed"); });
      solved = false;
      gridEl.classList.remove("solved");
      sel = null;
      paint();
      clueBar.textContent = "Tap a square to start";
      say(msg, "");
    });

    paint();
  })();

  /* ==================================================================
     "because you STOLE my heart" sticker, slapped onto the board on a win
  ================================================================== */
  const sticker = $("#wg-sticker");
  function showHeart() {
    sticker.classList.remove("placed", "beat");
    sticker.hidden = false;
    sticker.style.animation = "none"; void sticker.offsetWidth; sticker.style.animation = ""; // replay the slap
  }
  function hideHeart() { sticker.hidden = true; }
  // tapping the landed sticker makes it beat three times
  sticker.addEventListener("click", () => {
    if (!sticker.classList.contains("placed")) return;
    sticker.classList.remove("beat"); void sticker.offsetWidth; sticker.classList.add("beat");
  });
  sticker.addEventListener("animationend", (e) => {
    if (e.animationName === "stickerSlap") sticker.classList.add("placed");
    if (e.animationName === "stickerBeat") sticker.classList.remove("beat");
  });

  /* ==================================================================
     WORD GUESS (six tries at a five-letter word)
  ================================================================== */
  const WORD = "STOLE";

  (function wordGuess() {
    const board = $("#wg-board");
    const keysEl = $("#wg-keys");
    const msg = $("#wg-msg");
    const again = $("#wg-again");
    const LEN = WORD.length, TRIES = 6;
    const WIN_LINES = ["first try?! locked tfreak in", "amazing!", "too good", "nice one", "got it!", "man you almost flopped that"];
    let rowsEl = [], guesses = [], current = "", over = false, busy = false;
    const keyState = {};
    const keyEls = {};

    // board
    for (let r = 0; r < TRIES; r++) {
      const row = document.createElement("div");
      row.className = "wg-row";
      for (let i = 0; i < LEN; i++) {
        const t = document.createElement("div");
        t.className = "wg-tile";
        row.appendChild(t);
      }
      board.appendChild(row);
      rowsEl.push(row);
    }

    // on-screen keyboard
    ["qwertyuiop", "asdfghjkl", "+zxcvbnm-"].forEach((line) => {
      const row = document.createElement("div");
      row.className = "wg-keyrow";
      for (const ch of line) {
        const b = document.createElement("button");
        b.type = "button";
        b.tabIndex = -1;
        b.className = "wg-key";
        if (ch === "+") { b.textContent = "enter"; b.classList.add("wide"); b.dataset.k = "Enter"; }
        else if (ch === "-") { b.textContent = "⌫"; b.classList.add("wide"); b.dataset.k = "Backspace"; b.setAttribute("aria-label", "Delete"); }
        else { b.textContent = ch; b.dataset.k = ch; keyEls[ch] = b; }
        b.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus on the board
        b.addEventListener("click", () => handle(b.dataset.k));
        row.appendChild(b);
      }
      keysEl.appendChild(row);
    });

    board.addEventListener("pointerdown", () => board.focus({ preventScroll: true }));
    addEventListener("keydown", (e) => {
      if (activeGame !== "word" || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (tag === "BUTTON" && e.key === "Enter" && document.activeElement !== board) return;
      if (/^[a-z]$/i.test(e.key) || e.key === "Enter" || e.key === "Backspace") {
        e.preventDefault();
        handle(e.key);
      }
    });

    function drawCurrent() {
      const row = rowsEl[guesses.length];
      if (!row) return;
      [...row.children].forEach((t, i) => {
        const ch = current[i] || "";
        if (t.textContent !== ch) {
          t.textContent = ch;
          t.classList.toggle("filled", !!ch);
        }
      });
    }

    function score(guess) {
      const res = Array(LEN).fill("absent");
      const left = {};
      for (let i = 0; i < LEN; i++) {
        if (guess[i] === WORD[i]) res[i] = "correct";
        else left[WORD[i]] = (left[WORD[i]] || 0) + 1;
      }
      for (let i = 0; i < LEN; i++) {
        if (res[i] !== "correct" && left[guess[i]]) { res[i] = "present"; left[guess[i]]--; }
      }
      return res;
    }

    const rank = { absent: 1, present: 2, correct: 3 };

    async function submit() {
      const row = rowsEl[guesses.length];
      if (current.length < LEN) {
        row.classList.remove("shake"); void row.offsetWidth; row.classList.add("shake");
        return say(msg, "Not enough letters", 1500);
      }
      busy = true;
      const guess = current.toUpperCase();
      const res = score(guess);
      const tiles = [...row.children];
      tiles.forEach((t, i) => {
        setTimeout(() => {
          t.classList.add("flip");
          setTimeout(() => t.classList.add(res[i]), 250);
        }, i * 250);
      });
      [...guess.toLowerCase()].forEach((ch, i) => {
        if ((rank[res[i]] || 0) > (rank[keyState[ch]] || 0)) {
          keyState[ch] = res[i];
          keyEls[ch].classList.remove("absent", "present", "correct");
          keyEls[ch].classList.add(res[i]);
        }
      });
      guesses.push(guess);
      current = "";
      await wait(LEN * 250 + 300);
      busy = false;
      if (guess === WORD) {
        over = true;
        row.classList.add("win");
        say(msg, WIN_LINES[guesses.length - 1]);
        again.hidden = false;
        setTimeout(showHeart, 900); // let the tiles finish their hop first
      } else if (guesses.length === TRIES) {
        over = true;
        say(msg, `The word was ${WORD}. Next time!`);
        again.hidden = false;
      }
    }

    function handle(k) {
      if (over || busy) return;
      if (k === "Enter") return submit();
      if (k === "Backspace") current = current.slice(0, -1);
      else if (/^[a-z]$/i.test(k) && current.length < LEN) current += k.toUpperCase();
      drawCurrent();
    }

    again.addEventListener("click", () => {
      guesses = []; current = ""; over = false;
      rowsEl.forEach((row) => {
        row.className = "wg-row";
        [...row.children].forEach((t) => { t.className = "wg-tile"; t.textContent = ""; });
      });
      Object.keys(keyState).forEach((k) => delete keyState[k]);
      Object.values(keyEls).forEach((b) => b.classList.remove("absent", "present", "correct"));
      again.hidden = true;
      hideHeart();
      say(msg, "");
      board.focus({ preventScroll: true });
      activeGame = "word";
    });
  })();

  /* ==================================================================
     FOUR BY FOUR (sort sixteen words into four groups)
  ================================================================== */
  const GROUPS = [
    { title: "PLACES WE HAVE GONE ON DATES TO", words: ["MUSEUM", "ARCADE", "CAFE", "RINK"] },
    { title: "THINGS WE HAVE TAKEN TOGETHER", words: ["WALK", "SHOT", "PHOTO", "STUDY BREAK"] },
    { title: "THINGS THAT DIFFER BETWEEN US", words: ["BODY TEMP", "SHOWER TIME", "MAJOR", "MUSIC TASTE"] },
    { title: "MOVIES WE'VE WATCHED TOGETHER", words: ["BALLERINA", "BORAT", "INTERSTELLAR", "KILL BILL"] },
  ];

  (function groups() {
    const boardEl = $("#gr-board");
    const msg = $("#gr-msg");
    const dots = $("#gr-dots");
    const submitBtn = $("#gr-submit");
    const shuffleBtn = $("#gr-shuffle");
    const deselectBtn = $("#gr-deselect");
    const again = $("#gr-again");
    const MAX_MISTAKES = 4;
    const groupOf = new Map(GROUPS.flatMap((g, gi) => g.words.map((w) => [w, gi])));
    let remaining, solved, selected, mistakes, tried, over, busy;
    let fresh = -1; // the group that was just solved: only it gets the pop-in animation

    function reset() {
      remaining = shuffle(GROUPS.flatMap((g) => g.words));
      solved = [];
      selected = new Set();
      mistakes = 0;
      tried = new Set();
      over = false;
      busy = false;
      [shuffleBtn, deselectBtn, submitBtn].forEach((b) => (b.hidden = false));
      again.hidden = true;
      say(msg, "");
      render();
    }

    function render() {
      boardEl.innerHTML = "";
      solved.forEach((gi) => {
        const g = GROUPS[gi];
        const bar = document.createElement("div");
        bar.className = `gr-group c${gi}` + (gi === fresh ? " fresh" : "");
        bar.innerHTML = `<strong>${g.title}</strong><span>${g.words.join(", ")}</span>`;
        boardEl.appendChild(bar);
      });
      fresh = -1; // later re-renders (tile clicks, shuffles) leave solved bars still
      if (remaining.length) {
        const tiles = document.createElement("div");
        tiles.className = "gr-tiles";
        remaining.forEach((w) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "gr-tile" + (selected.has(w) ? " sel" : "");
          b.textContent = w;
          b.setAttribute("aria-pressed", selected.has(w));
          b.addEventListener("click", () => toggle(w));
          tiles.appendChild(b);
        });
        boardEl.appendChild(tiles);
        fitTiles();
      }
      dots.innerHTML = Array.from({ length: MAX_MISTAKES }, (_, i) => `<i class="${i < mistakes ? "used" : ""}"></i>`).join("");
      dots.setAttribute("aria-label", `${MAX_MISTAKES - mistakes} mistakes left`);
      submitBtn.disabled = over || busy || selected.size !== 4;
      deselectBtn.disabled = over || !selected.size;
      shuffleBtn.disabled = over;
    }

    // shrink the text of any tile whose longest word is wider than the tile
    function fitTiles() {
      boardEl.querySelectorAll(".gr-tile").forEach((t) => {
        t.style.fontSize = "";
        let size = parseFloat(getComputedStyle(t).fontSize);
        while (t.scrollWidth > t.clientWidth && size > 8) {
          size -= 0.5;
          t.style.fontSize = size + "px";
        }
      });
    }
    // refit whenever the board changes size (including when the games page first appears)
    new ResizeObserver(fitTiles).observe(boardEl);

    function toggle(w) {
      if (over || busy) return;
      if (selected.has(w)) selected.delete(w);
      else if (selected.size < 4) selected.add(w);
      render();
    }

    async function submit() {
      if (selected.size !== 4 || over || busy) return;
      const pick = [...selected];
      const sig = pick.slice().sort().join("|");
      if (tried.has(sig)) return say(msg, "Already guessed!", 1800);
      tried.add(sig);
      busy = true;
      render();

      // little hop on the chosen tiles
      const tileEls = [...boardEl.querySelectorAll(".gr-tile.sel")];
      tileEls.forEach((t, i) => { t.style.animationDelay = i * 80 + "ms"; t.classList.add("jump"); });
      await wait(650);

      const gis = pick.map((w) => groupOf.get(w));
      const counts = {};
      gis.forEach((g) => (counts[g] = (counts[g] || 0) + 1));
      const best = Math.max(...Object.values(counts));

      if (best === 4) {
        const gi = gis[0];
        solved.push(gi);
        fresh = gi;
        remaining = remaining.filter((w) => !selected.has(w));
        selected.clear();
        busy = false;
        if (solved.length === GROUPS.length) finish(true);
        else render();
        return;
      }

      mistakes++;
      busy = false;
      render();
      const grid = boardEl.querySelector(".gr-tiles");
      grid.classList.add("shake");
      setTimeout(() => grid.classList.remove("shake"), 500);
      if (mistakes >= MAX_MISTAKES) return finish(false);
      say(msg, best === 3 ? "One away..." : "Not quite!", 1800);
    }

    async function finish(won) {
      over = true;
      selected.clear();
      if (!won) {
        say(msg, "Out of tries! Here's how they fit:");
        for (let gi = 0; gi < GROUPS.length; gi++) {
          if (solved.includes(gi)) continue;
          await wait(700);
          solved.push(gi);
          fresh = gi;
          remaining = remaining.filter((w) => groupOf.get(w) !== gi);
          render();
        }
      } else {
        render();
        say(msg, "GOT EMMMM");
      }
      [shuffleBtn, deselectBtn, submitBtn].forEach((b) => (b.hidden = true));
      again.hidden = false;
    }

    shuffleBtn.addEventListener("click", () => { remaining = shuffle(remaining); render(); });
    deselectBtn.addEventListener("click", () => { selected.clear(); render(); });
    submitBtn.addEventListener("click", submit);
    again.addEventListener("click", reset);

    reset();
  })();
})();
