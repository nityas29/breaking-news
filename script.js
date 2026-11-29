(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = (ms) => (reduceMotion ? Math.min(ms, 200) : ms);

  /* ------------------------------------------------------------------
     Page scale: the newspaper is a fixed 1280px-wide design, so shrink
     it to fit narrow screens.
  ------------------------------------------------------------------ */
  function setScale() {
    const s = Math.min(1, document.documentElement.clientWidth / 1280);
    document.documentElement.style.setProperty("--s", s);
  }
  setScale();
  addEventListener("resize", setScale);
  const pageScale = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--s")) || 1;

  /* ------------------------------------------------------------------
     LANDING: rain
  ------------------------------------------------------------------ */
  const rain = (() => {
    const canvas = $("#rain");
    const ctx = canvas.getContext("2d");
    let drops = [], splashes = [], w = 0, h = 0, raf = 0, running = false;

    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round((w * h) / (reduceMotion ? 26000 : 9000));
      drops = Array.from({ length: count }, () => newDrop(true));
    }
    function newDrop(anywhere) {
      const z = Math.random(); // depth: far drops are smaller, slower, fainter
      return {
        x: Math.random() * (w + 100) - 50,
        y: anywhere ? Math.random() * h : -30 - Math.random() * h * 0.3,
        len: 10 + z * 18,
        speed: (reduceMotion ? 3 : 7) + z * 9,
        alpha: 0.10 + z * 0.22,
        width: 0.8 + z * 0.9,
      };
    }
    function frame() {
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = "round";
      const slant = 0.18;
      for (const d of drops) {
        d.y += d.speed;
        d.x += d.speed * slant;
        if (d.y > h) {
          if (Math.random() < 0.35) splashes.push({ x: d.x, y: h - 2 - Math.random() * 6, r: 0, a: d.alpha });
          Object.assign(d, newDrop(false));
        }
        ctx.strokeStyle = `rgba(23, 28, 65, ${d.alpha})`;
        ctx.lineWidth = d.width;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * slant, d.y - d.len);
        ctx.stroke();
      }
      splashes = splashes.filter((s) => s.a > 0.01);
      for (const s of splashes) {
        s.r += 0.6; s.a *= 0.9;
        ctx.strokeStyle = `rgba(23, 28, 65, ${s.a})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.r * 2, s.r * 0.6, 0, Math.PI, 2 * Math.PI);
        ctx.stroke();
      }
      if (running) raf = requestAnimationFrame(frame);
    }
    addEventListener("resize", () => running && resize());
    return {
      start() { running = true; resize(); raf = requestAnimationFrame(frame); },
      stop() { running = false; cancelAnimationFrame(raf); },
    };
  })();
  rain.start();

  /* ------------------------------------------------------------------
     LANDING: typed-in text
  ------------------------------------------------------------------ */
  (async function typeIn() {
    const lines = [...document.querySelectorAll(".typed-line")];
    const caret = document.createElement("span");
    caret.className = "caret";
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(700);
    for (const line of lines) {
      const text = line.dataset.text;
      line.after(caret);
      for (let i = 1; i <= text.length; i++) {
        line.textContent = text.slice(0, i);
        const ch = text[i - 1];
        await wait(reduceMotion ? 5 : ch === "." ? 260 : ch === " " ? 70 : 45 + Math.random() * 40);
      }
      await wait(450);
    }
  })();

  /* ------------------------------------------------------------------
     LANDING -> OPENING: newspaper expands into the front page
  ------------------------------------------------------------------ */
  const landing = $("#landing");
  const opening = $("#opening");
  const games = $("#games");
  const newspaperBtn = $("#newspaper");
  let opened = false;

  newspaperBtn.addEventListener("click", () => {
    if (opened) return;
    opened = true;
    const paper = newspaperBtn.querySelector("img");
    const r = paper.getBoundingClientRect();
    newspaperBtn.style.animation = "none";

    document.body.classList.add("locked");
    scrollTo(0, 0);
    opening.hidden = false;
    opening.style.background = "transparent";
    const stage = opening.querySelector(".stage");
    const sr = stage.getBoundingClientRect();
    const visibleH = Math.min(sr.height, innerHeight);

    // shrink the visible part of the page down onto the newspaper drawing
    const k = Math.max(r.width / sr.width, r.height / visibleH) * 0.9;
    const dx = r.left + r.width / 2 - (sr.left + (sr.width * k) / 2);
    const dy = r.top + r.height / 2 - (sr.top + (visibleH * k) / 2);
    stage.style.transformOrigin = "0 0";

    const d = dur(1100);
    paper.animate(
      [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.5) rotate(6deg)", opacity: 0 }],
      { duration: d * 0.45, easing: "ease-in", fill: "forwards" }
    );
    stage.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(-8deg)`, opacity: 0, borderRadius: "40px" },
        { opacity: 1, offset: 0.3 },
        { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1, borderRadius: "0px" },
      ],
      { duration: d, easing: "cubic-bezier(.25,.8,.25,1)" }
    ).finished.then(() => {
      stage.style.transformOrigin = "";
      opening.style.background = "";
      landing.remove();
      rain.stop();
      document.body.classList.remove("locked");
      startBlinking();
    });
  });

  /* ------------------------------------------------------------------
     OPENING: corner critters blink between their two poses
  ------------------------------------------------------------------ */
  let blinkingStarted = false;
  function startBlinking() {
    if (blinkingStarted) return;
    blinkingStarted = true;
    document.querySelectorAll("[data-blink]").forEach((el, i) => {
      const loop = () => {
        el.classList.add("blink");
        const doubleBlink = Math.random() < 0.25;
        setTimeout(() => {
          el.classList.remove("blink");
          if (doubleBlink) {
            setTimeout(() => {
              el.classList.add("blink");
              setTimeout(() => el.classList.remove("blink"), 160);
            }, 180);
          }
          setTimeout(loop, 1800 + Math.random() * 2200);
        }, 180);
      };
      setTimeout(loop, 600 + i * 900);
    });
  }

  /* ------------------------------------------------------------------
     CARDS
     All card art is built at the Figma size (215 x 305) and scaled.
  ------------------------------------------------------------------ */
  const A = "assets/cards/";
  const header = (name, extra = "") =>
    `<div class="hdr"></div><img src="${A}${name}-header.webp" alt="" style="left:62px;top:8px;width:92.543px;height:95px">${extra}`;

  const CARD_ART = {
    mysteryFace: `
      <div class="border"></div>
      <img src="assets/opening/mystery-card-face.webp" alt="Mystery memory! Click to reveal" style="left:5px;top:23px;width:210px;height:258px">`,
    fortuneFace: `
      <img class="cover" src="assets/opening/fortune-card-face.webp" alt="What's your fortune? Pick an object to find out!" style="left:3px;top:13px;width:207px;height:282px">
      <div class="border"></div>`,
    memory1: `
      <div class="fill navy"></div>
      <div class="crop" style="left:21px;top:28px;width:174px;height:185px"><img src="${A}memory1-photo.webp" alt="Memory photo" style="left:-25.22%;top:0;width:141.72%;height:100%"></div>
      <div class="crop" style="left:10px;top:213px;width:195px;height:80px"><img src="${A}memory1-caption.webp" alt="2 lips!" style="left:-18.72%;top:-163.23%;width:135.42%;height:437.31%"></div>`,
    memory2: `
      <div class="fill navy"></div>
      <div class="crop" style="left:21px;top:28px;width:174px;height:185px"><img src="${A}memory2-photo.webp" alt="Memory photo at Lake 22" style="left:0;top:-6.94%;width:100%;height:125.41%"></div>
      <img src="${A}memory2-caption.webp" alt="Lake 22" style="left:24px;top:220px;width:167px;height:77px">`,
    memory3: `
      <div class="fill navy"></div>
      <div class="crop" style="left:21px;top:28px;width:174px;height:164px"><img src="${A}memory3-photo.webp" alt="Memory photo at the gym" style="left:-12.81%;top:0;width:125.63%;height:100%"></div>
      <div class="crop" style="left:41px;top:200px;width:133px;height:94px"><img src="${A}memory3-caption.webp" alt="Gym date!" style="left:0;top:-48.05%;width:100%;height:188.65%"></div>`,
    memory4: `
      <div class="fill navy"></div>
      <div class="crop" style="left:21px;top:28px;width:174px;height:185px"><img src="${A}memory4-photo.webp" alt="Memory photo with a cherry blossom" style="left:0;top:-12.7%;width:100%;height:125.41%"></div>
      <div class="crop" style="left:0;top:221px;width:206px;height:73px"><img src="${A}memory-captions-sheet.webp" alt="Cherry blossoms" style="left:0;top:-5.21%;width:100%;height:375.51%"></div>`,
    memory5: `
      <div class="fill navy"></div>
      <button type="button" class="crop swap-photo" aria-label="Switch photo" style="left:21px;top:28px;width:174px;height:185px">
        <img src="${A}memory5-photo.webp" alt="Memory photo on the bus" style="left:-24.5%;top:-2.57%;width:149%;height:105.14%">
        <img class="alt" src="${A}memory5-photo-sleepy.webp" alt="Memory photo, both asleep" style="left:-24.5%;top:-2.57%;width:149%;height:105.14%">
        <span class="click-me">click me</span>
      </button>
      <div class="crop" style="left:-6px;top:217px;width:228px;height:75px"><img src="${A}memory-captions-sheet.webp" alt="Chonk shoo... mimimimi..." style="left:-0.17%;top:-106.4%;width:100%;height:405.56%"></div>`,
    memory6: `
      <div class="fill navy"></div>
      <div class="crop" style="left:21px;top:28px;width:174px;height:185px"><img src="${A}memory6-photo.webp" alt="Memory photo in a bookstore" style="left:0;top:0.02%;width:100%;height:125.41%"></div>
      <div class="crop" style="left:2px;top:223px;width:213px;height:70px"><img src="${A}memory-captions-sheet.webp" alt="Fremont!" style="left:-0.11%;top:-298.2%;width:100%;height:405.56%"></div>`,
    pineapple: header("pineapple", `
      <img src="${A}pineapple-v5.svg" alt="" style="left:129.85px;top:81.67px;width:3.58px;height:3.096px">
      <img src="${A}pineapple-v6.svg" alt="" style="left:127.94px;top:77.55px;width:4.961px;height:9.798px">
      <img class="cover" src="${A}pineapple-body.webp" alt="Some mouth-watering eats await you..." style="left:35px;top:114px;width:151px;height:179px">`),
    ball: header("ball", `
      <img class="cover" src="${A}ball-body.webp" alt="Max will sniff your ear crazy style." style="left:36px;top:123px;width:144px;height:145px">`),
    pencil: `
      <div class="hdr"></div>
      <img src="${A}pencil-header.webp" alt="" style="left:66.8px;top:-4.76px;width:75.587px;height:121.707px;transform:rotate(-60.1deg)">
      <img class="cover" src="${A}pencil-body.webp" alt="Loads and loads of luck and strength await you for finals! #locked" style="left:36px;top:119px;width:143px;height:183px">
      <img src="${A}pencil-v7.svg" alt="" style="left:77.26px;top:167.49px;width:11.673px;height:14.492px">
      <img src="${A}pencil-v8.svg" alt="" style="left:69.59px;top:166.13px;width:5.988px;height:4.776px">`,
    teddy: header("teddy", `
      <img class="cover" src="${A}teddy-body.webp" alt="Nitya will give you a bear hug." style="left:17px;top:132px;width:182px;height:140px">`),
    sock: header("sock", `
      <img class="cover" src="${A}sock-body.webp" alt="May your socks + toes stay toasty and dry this winter" style="left:13px;top:114px;width:189px;height:183px">`),
  };

  const MEMORIES = ["memory1", "memory2", "memory3", "memory4", "memory5", "memory6"];

  // Where each drawing sits on the fortune card (Figma px within 215 x 305)
  const HOTSPOTS = [
    { card: "pineapple", label: "Grilled pineapple", l: 16, t: 114, w: 84, h: 74 },
    { card: "ball",      label: "Ball",              l: 128, t: 116, w: 70, h: 76 },
    { card: "teddy",     label: "Teddy bear",        l: 12, t: 194, w: 74, h: 100 },
    { card: "sock",      label: "Sock",              l: 130, t: 202, w: 76, h: 90 },
    { card: "pencil",    label: "#1 pencil",         l: 92, t: 156, w: 44, h: 72 },
  ];
  const hotspotsHTML = () =>
    HOTSPOTS.map(
      (h) => `<button type="button" class="hotspot" data-card="${h.card}" aria-label="${h.label}"
        style="left:${h.l}px;top:${h.t}px;width:${h.w}px;height:${h.h}px"></button>`
    ).join("");

  const art = (html) => `<div class="card-art">${html}</div>`;
  const mysteryCard = $("#mystery-card");
  const fortuneCard = $("#fortune-card");
  mysteryCard.innerHTML = art(CARD_ART.mysteryFace);
  fortuneCard.innerHTML = art(CARD_ART.fortuneFace + hotspotsHTML());

  /* ------------------------------------------------------------------
     Zoom-to-centre + flip overlay
  ------------------------------------------------------------------ */
  const overlay = $("#card-overlay");
  const flipCard = $(".flip-card", overlay);
  const flipInner = $(".flip-inner", overlay);
  const frontFace = $(".face.front", overlay);
  const backFace = $(".face.back", overlay);
  let state = null; // { source, flipped, busy }

  function targetBox() {
    let h = Math.min(innerHeight * 0.82, 640);
    let w = (h * 215) / 305;
    if (w > innerWidth * 0.88) { w = innerWidth * 0.88; h = (w * 305) / 215; }
    return { w, h, left: (innerWidth - w) / 2, top: (innerHeight - h) / 2 };
  }
  function fromSourceTransform(source, box) {
    const r = source.getBoundingClientRect();
    const k = r.width / box.w;
    return `translate(${r.left - box.left}px, ${r.top - box.top}px) scale(${k})`;
  }
  function fillFace(face, html, box) {
    face.innerHTML = art(html);
    face.firstElementChild.style.transform = `scale(${box.w / 215})`;
  }

  // Open a card from `source`. If backKey is given it flips straight to that
  // card; otherwise it just zooms (used for the fortune card on small screens).
  function openCard(source, frontHTML, backKey) {
    if (state) return;
    const box = targetBox();
    state = { source, flipped: !!backKey, busy: true };
    fillFace(frontFace, frontHTML, box);
    if (backKey) fillFace(backFace, CARD_ART[backKey], box);
    else backFace.innerHTML = "";

    Object.assign(flipCard.style, { left: box.left + "px", top: box.top + "px", width: box.w + "px", height: box.h + "px" });
    overlay.hidden = false;
    source.classList.add("away");
    document.body.classList.add("locked");

    const d = dur(850);
    $(".backdrop", overlay).animate([{ opacity: 0 }, { opacity: 1 }], { duration: d * 0.6, fill: "both" });
    flipCard.animate(
      [{ transform: fromSourceTransform(source, box) }, { transform: "none" }],
      { duration: d, easing: "cubic-bezier(.3,.9,.3,1)", fill: "both" }
    );
    const spin = flipInner.animate(
      [{ transform: "rotateY(0deg)" }, { transform: backKey ? "rotateY(180deg)" : "rotateY(0deg)" }],
      { duration: d, easing: "cubic-bezier(.45,.05,.3,1)", fill: "both" }
    );
    spin.finished.then(() => { state && (state.busy = false); });
  }

  // Zoomed fortune card (small screens): picking a drawing flips it over.
  function flipZoomed(backKey) {
    if (!state || state.busy || state.flipped) return;
    state.busy = true;
    state.flipped = true;
    fillFace(backFace, CARD_ART[backKey], targetBox());
    flipInner.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }], {
      duration: dur(700), easing: "cubic-bezier(.45,.05,.3,1)", fill: "both",
    }).finished.then(() => (state.busy = false));
  }

  function closeCard() {
    if (!state || state.busy) return;
    state.busy = true;
    const { source, flipped } = state;
    const box = targetBox();
    const d = dur(750);
    $(".backdrop", overlay).animate([{ opacity: 1 }, { opacity: 0 }], { duration: d, fill: "both" });
    flipInner.animate(
      [{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }, { transform: "rotateY(0deg)" }],
      { duration: d, easing: "cubic-bezier(.45,.05,.3,1)", fill: "both" }
    );
    flipCard.animate(
      [{ transform: "none" }, { transform: fromSourceTransform(source, box) }],
      { duration: d, easing: "cubic-bezier(.6,0,.4,1)", fill: "both" }
    ).finished.then(() => {
      overlay.hidden = true;
      source.classList.remove("away");
      document.body.classList.remove("locked");
      flipCard.getAnimations().forEach((a) => a.cancel());
      flipInner.getAnimations().forEach((a) => a.cancel());
      state = null;
    });
  }

  mysteryCard.addEventListener("click", () => {
    // every memory has the same chance
    const pick = MEMORIES[Math.floor(Math.random() * MEMORIES.length)];
    openCard(mysteryCard, CARD_ART.mysteryFace, pick);
  });

  // On the page: on roomy screens a drawing flips straight to its card;
  // on small screens the first tap zooms the card so the drawings are tappable.
  fortuneCard.addEventListener("click", (e) => {
    const spot = e.target.closest(".hotspot");
    const small = pageScale() < 0.75;
    if (small) openCard(fortuneCard, CARD_ART.fortuneFace + hotspotsHTML(), null);
    else if (spot) openCard(fortuneCard, CARD_ART.fortuneFace, spot.dataset.card);
  });

  overlay.addEventListener("click", (e) => {
    const spot = e.target.closest(".hotspot");
    if (spot) return flipZoomed(spot.dataset.card);
    const swap = e.target.closest(".swap-photo");
    if (swap) return swap.classList.toggle("swapped"); // memory 5: flip between its two photos
    if (e.target.closest(".flip-card")) return; // clicks on the card itself don't close it
    closeCard();
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCard();
  });
  addEventListener("resize", () => {
    if (!state || state.busy) return;
    const box = targetBox();
    Object.assign(flipCard.style, { left: box.left + "px", top: box.top + "px", width: box.w + "px", height: box.h + "px" });
    [frontFace, backFace].forEach((f) => f.firstElementChild && (f.firstElementChild.style.transform = `scale(${box.w / 215})`));
  });

  /* ------------------------------------------------------------------
     Page-turn between the front page and the games page
  ------------------------------------------------------------------ */
  let turning = false;
  function turnPage(fromView, toView, forward) {
    if (turning) return;
    turning = true;
    const y = scrollY;
    // the page being turned is always the front page; it sits on top
    const front = forward ? fromView : toView;
    const other = forward ? toView : fromView;
    const frontY = forward ? y : 0;

    other.hidden = false;
    other.classList.add("under");
    other.scrollTop = forward ? 0 : y; // games page stays where you were when flipping back
    front.hidden = false;
    front.classList.add("flipping");
    const stage = $(".stage", front);
    stage.style.marginTop = -frontY + "px";
    stage.style.transformOrigin = `0px ${frontY + innerHeight / 2}px`;

    const closed = "rotateY(0deg)", open = "rotateY(-180deg)";
    const anim = stage.animate(
      [
        { transform: forward ? closed : open, "--shade": forward ? 0 : 1 },
        { transform: forward ? open : closed, "--shade": forward ? 1 : 0 },
      ],
      { duration: dur(1200), easing: "cubic-bezier(.6,.05,.35,1)" }
    );
    // CSS custom properties don't interpolate without @property, so drive the shade by hand
    const t0 = performance.now();
    const shade = () => {
      const p = Math.min(1, (performance.now() - t0) / dur(1200));
      stage.style.setProperty("--shade", forward ? p : 1 - p);
      if (p < 1) requestAnimationFrame(shade);
    };
    requestAnimationFrame(shade);

    anim.finished.then(() => {
      stage.style.marginTop = stage.style.transformOrigin = "";
      stage.style.removeProperty("--shade");
      front.classList.remove("flipping");
      other.classList.remove("under");
      fromView.hidden = true;
      toView.hidden = false;
      scrollTo(0, 0);
      turning = false;
    });
  }

  $("#flip-to-games").addEventListener("click", () => turnPage(opening, games, true));
  $("#back-to-front").addEventListener("click", () => turnPage(games, opening, false));
})();
