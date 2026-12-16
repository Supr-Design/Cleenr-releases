/* Cleenr site: ring maps drawn like the app's Disk Map, and the scroll story. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SVG = "http://www.w3.org/2000/svg";
  var PALETTE = ["#2f6bff", "#f25c0f", "#ff1f8e", "#c98a00", "#8a4dff", "#0da853"];

  // Example data only: a made-up home folder, in GB.
  var HOME = {
    name: "Home", children: [
      { name: "Library", children: [
        { name: "Developer", children: [
          { name: "Xcode", children: [{ name: "DerivedData", size: 38 }, { name: "Archives", size: 14 }] },
          { name: "CoreSimulator", children: [{ name: "Devices", size: 19 }, { name: "Caches", size: 3 }] }
        ] },
        { name: "Containers", children: [{ name: "Mail", size: 14 }, { name: "Messages", size: 11 }, { name: "Music", size: 13 }] },
        { name: "Application Support", children: [{ name: "Code", size: 12 }, { name: "Google", size: 9 }, { name: "Slack", size: 14 }] },
        { name: "Caches", children: [{ name: "Safari", size: 6 }, { name: "Homebrew", size: 8 }, { name: "pip", size: 7 }] }
      ] },
      { name: "Projects", children: [
        { name: "web-app", children: [{ name: "node_modules", size: 19 }, { name: "dist", size: 9 }] },
        { name: "mobile", children: [{ name: "android/build", size: 14 }, { name: "ios/Pods", size: 8 }] },
        { name: "api", children: [{ name: "node_modules", size: 12 }, { name: ".venv", size: 6 }] },
        { name: "scripts", size: 8 }
      ] },
      { name: "Movies", children: [{ name: "Exports", children: [{ name: "launch-final.mov", size: 26 }, { name: "draft-03.mov", size: 14 }] }, { name: "Screen recordings", size: 21 }] },
      { name: "Documents", children: [{ name: "Design", children: [{ name: "Brand", size: 14 }, { name: "Product", size: 10 }] }, { name: "Notes", size: 12 }, { name: "Invoices", size: 6 }] },
      { name: "Downloads", children: [{ name: "Installers", children: [{ name: "Xcode_26.xip", size: 9 }, { name: "Docker.dmg", size: 3 }, { name: "Other .pkg", size: 6 }] }, { name: "Archives", size: 9 }] },
      { name: "Pictures", size: 18 }
    ]
  };

  // Sizes add up from the leaves, and every node learns its parent.
  function prepare(node, parent) {
    node.parent = parent || null;
    if (node.children) {
      node.size = 0;
      node.children.forEach(function (child) { prepare(child, node); node.size += child.size; });
      node.children.sort(function (a, b) { return b.size - a.size; });
    }
    return node;
  }
  prepare(HOME);

  function fileCount(node) {
    if (!node.children) return 1;
    return node.children.reduce(function (sum, child) { return sum + fileCount(child); }, 0);
  }

  // Angles run clockwise from twelve o'clock, as the app draws them.
  function sectorPath(a0, a1, r0, r1) {
    var span = Math.min(a1 - a0, Math.PI * 2 - 0.0001);
    a1 = a0 + span;
    var large = span > Math.PI ? 1 : 0;
    function pt(r, a) { return (r * Math.sin(a)).toFixed(2) + " " + (-r * Math.cos(a)).toFixed(2); }
    return "M" + pt(r1, a0) + " A" + r1 + " " + r1 + " 0 " + large + " 1 " + pt(r1, a1) +
      " L" + pt(r0, a1) + " A" + r0 + " " + r0 + " 0 " + large + " 0 " + pt(r0, a0) + " Z";
  }

  function shade(hex, amount) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.round((n >> 16) * (1 - amount)), g = Math.round(((n >> 8) & 255) * (1 - amount)), b = Math.round((n & 255) * (1 - amount));
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function segments(root, depth) {
    var out = [];
    (function walk(node, level, start, span, branch) {
      if (level > depth || !node.children) return;
      var cursor = start;
      node.children.forEach(function (child, index) {
        var share = span * child.size / node.size;
        var b = branch === null ? index : branch;
        if (share > 0.004) {
          out.push({ node: child, depth: level, start: cursor, end: cursor + share, branch: b });
          walk(child, level + 1, cursor, share, b);
        }
        cursor += share;
      });
    })(root, 1, 0, 1, null);
    return out;
  }

  function colorFor(seg) {
    var base = PALETTE[seg.branch % PALETTE.length];
    if (!seg.node.children) return shade(base, 0.45);
    return shade(base, (seg.depth - 1) * 0.18);
  }

  /* A ring map in an SVG. Returns an object that can sweep in and change folder. */
  function RingMap(svg, root, options) {
    options = options || {};
    var outer = 290, hole = options.hole || 78, gap = 2;
    // An opening, as a share of the turn, centred on three o'clock: the rings then read as a C.
    var opening = options.opening || 0;
    var first = opening ? 0.25 + opening / 2 : 0, span = 1 - opening;
    var ring = (outer - hole) / 3;
    var group = document.createElementNS(SVG, "g");
    var hub = document.createElementNS(SVG, "g");
    svg.appendChild(group);
    svg.appendChild(hub);
    var state = { root: root, segs: [], paths: [], progress: 1 };

    function draw() {
      var p = state.progress;
      state.segs.forEach(function (seg, i) {
        var inner = hole + (seg.depth - 1) * ring;
        var a0 = (first + seg.start * span * p) * Math.PI * 2, a1 = (first + seg.end * span * p) * Math.PI * 2;
        state.paths[i].setAttribute("d", sectorPath(a0, a1, inner + gap, inner + ring - gap));
      });
    }

    function renderHub(focus) {
      hub.innerHTML = "";
      var disc = document.createElementNS(SVG, "circle");
      disc.setAttribute("r", hole - 10);
      disc.setAttribute("fill", options.hubFill || "#171717");
      disc.setAttribute("stroke", "#3a3a3a");
      disc.setAttribute("stroke-width", "2");
      hub.appendChild(disc);
      if (options.plainHub) {
        var core = document.createElementNS(SVG, "circle");
        core.setAttribute("r", 18);
        core.setAttribute("fill", "#121212");
        hub.appendChild(core);
        if (opening) {
          // The hazard square sits in the opening, where the space was cleared.
          var side = 62, cx = hole + ring * 1.15;
          var square = document.createElementNS(SVG, "rect");
          square.setAttribute("class", "hero-square");
          square.setAttribute("x", cx - side / 2);
          square.setAttribute("y", -side / 2);
          square.setAttribute("width", side);
          square.setAttribute("height", side);
          square.setAttribute("fill", "#ff2a2a");
          square.setAttribute("stroke", "#f4f4f0");
          square.setAttribute("stroke-width", 5);
          hub.appendChild(square);
        }
        return;
      }
      var target = focus || state.root;
      var name = document.createElementNS(SVG, "text");
      name.setAttribute("class", "hub-text");
      name.setAttribute("text-anchor", "middle");
      name.setAttribute("y", -4);
      name.setAttribute("font-size", target.name.length > 12 ? 13 : 16);
      name.textContent = target.name.length > 16 ? target.name.slice(0, 15) + "…" : target.name;
      var size = document.createElementNS(SVG, "text");
      size.setAttribute("class", "hub-sub");
      size.setAttribute("text-anchor", "middle");
      size.setAttribute("y", 20);
      size.setAttribute("font-size", 17);
      size.textContent = target.size + " GB";
      hub.appendChild(name);
      hub.appendChild(size);
      if (!focus && state.root.parent) {
        var up = document.createElementNS(SVG, "text");
        up.setAttribute("class", "hub-sub");
        up.setAttribute("text-anchor", "middle");
        up.setAttribute("y", 42);
        up.setAttribute("font-size", 11);
        up.setAttribute("fill", "#9a9a9a");
        up.textContent = "<  UP";
        hub.appendChild(up);
      }
    }

    function build(newRoot) {
      state.root = newRoot;
      group.innerHTML = "";
      state.segs = segments(newRoot, 3);
      state.paths = state.segs.map(function (seg) {
        var path = document.createElementNS(SVG, "path");
        path.setAttribute("class", "seg");
        path.setAttribute("fill", colorFor(seg));
        path.__seg = seg;
        group.appendChild(path);
        return path;
      });
      draw();
      renderHub(null);
    }

    function sweep(duration) {
      if (reduceMotion || !window.gsap) { state.progress = 1; draw(); return; }
      state.progress = 0;
      draw();
      gsap.to(state, { progress: 1, duration: duration || 1.1, ease: "power3.out", onUpdate: draw });
    }

    build(root);
    return { svg: svg, group: group, hub: hub, state: state, build: build, sweep: sweep, renderHub: renderHub, draw: draw };
  }

  /* Hero, walkthrough and demo maps. */
  var heroMap = RingMap(document.getElementById("hero-rings"), HOME, { plainHub: true, hubFill: "#f4f4f0", opening: 0.16 });
  var stepMap = RingMap(document.getElementById("step-rings"), HOME.children[0]);
  var demoSvg = document.getElementById("demo-rings");
  var demo = RingMap(demoSvg, HOME);
  var tip = document.getElementById("map-tip");
  var pathLabel = document.getElementById("map-path");
  var mapBox = demoSvg.parentElement;

  function breadcrumb(node) {
    var parts = [];
    for (var n = node; n; n = n.parent) parts.unshift(n.name);
    return parts.join("  /  ");
  }

  function describe(node, folder) {
    var share = node.size / folder.size * 100;
    var isFile = !node.children && /\.[a-z0-9]{2,4}$/i.test(node.name);
    var kind = node.children ? "Folder · " + fileCount(node) + " items" : isFile ? "File" : "Folder";
    return { kind: kind, share: (share < 10 ? share.toFixed(1) : Math.round(share)) + "% of " + folder.name };
  }

  function clearHot() {
    demo.state.paths.forEach(function (p) { p.classList.remove("hot"); });
  }

  demoSvg.addEventListener("pointermove", function (event) {
    var target = event.target.closest ? event.target.closest(".seg") : null;
    clearHot();
    if (!target) { tip.hidden = true; demo.renderHub(null); return; }
    // Outline the segment and the folders it sits inside.
    var seg = target.__seg;
    demo.state.paths.forEach(function (p) {
      for (var n = seg.node; n && n !== demo.state.root; n = n.parent) if (p.__seg.node === n) p.classList.add("hot");
    });
    demo.group.appendChild(target);
    var info = describe(seg.node, demo.state.root);
    tip.innerHTML = '<b><span class="sq" style="background:' + target.getAttribute("fill") + '"></span>' + seg.node.name + "</b>" +
      '<span class="v">' + seg.node.size + " GB</span>" +
      '<span class="m">' + info.kind + "</span>" +
      '<span class="m">' + info.share + "</span>" +
      '<span class="m" style="color:#eaeaea">' + (seg.node.children ? "Click to open" : "Click to select") + "</span>";
    tip.hidden = false;
    var box = mapBox.getBoundingClientRect();
    var x = event.clientX - box.left + 18, y = event.clientY - box.top + 14;
    if (x + 210 > box.width) x = event.clientX - box.left - 210;
    if (y + 130 > box.height) y = box.height - 130;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
    demo.renderHub(seg.node);
  });
  demoSvg.addEventListener("pointerleave", function () { tip.hidden = true; clearHot(); demo.renderHub(null); });

  function openFolder(node, inward) {
    tip.hidden = true;
    demo.build(node);
    pathLabel.textContent = breadcrumb(node);
    if (!reduceMotion && window.gsap) {
      gsap.fromTo(demo.group, { scale: inward ? 0.55 : 1.2, opacity: 0, svgOrigin: "0 0" },
        { scale: 1, opacity: 1, duration: 0.6, ease: "power3.out" });
      demo.sweep(0.7);
    }
  }

  demoSvg.addEventListener("click", function (event) {
    var target = event.target.closest ? event.target.closest(".seg") : null;
    if (target && target.__seg.node.children) { openFolder(target.__seg.node, true); return; }
    if (!target && event.target.closest && event.target.closest("g") === demo.hub && demo.state.root.parent) {
      openFolder(demo.state.root.parent, false);
    }
  });
  pathLabel.textContent = breadcrumb(HOME);

  /* Version, checksum and notes come from latest.json, the same file the app checks. */
  function escapeHTML(text) {
    return text.replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function inline(text) {
    return escapeHTML(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>");
  }
  function renderNotes(markdown) {
    var html = "", inList = false;
    markdown.split("\n").forEach(function (line) {
      if (/^\s*-\s+/.test(line)) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += "<li>" + inline(line.replace(/^\s*-\s+/, "")) + "</li>";
        return;
      }
      if (inList) { html += "</ul>"; inList = false; }
      if (/^#{2,4}\s+/.test(line)) {
        var heading = line.replace(/^#+\s+/, "");
        // The section already says "What's new".
        if (!/^what.s new$/i.test(heading.trim())) html += "<h4>" + inline(heading) + "</h4>";
      }
      else if (line.trim()) html += "<p>" + inline(line) + "</p>";
    });
    return html + (inList ? "</ul>" : "");
  }
  fetch("latest.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (latest) {
    if (!latest) return;
    var date = latest.published ? new Date(latest.published).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "";
    document.getElementById("cta-version").textContent = "Version " + latest.version + (date ? " · " + date : "");
    document.getElementById("cta-sha").textContent = latest.sha256 || "";
    document.getElementById("notes-meta").textContent = "Cleenr " + latest.version + (date ? ", released " + date : "") + ".";
    if (latest.notes) document.getElementById("notes-body").innerHTML = renderNotes(latest.notes);
  }).catch(function () {});

  /* Restore button in the bento. */
  var restoreBtn = document.getElementById("restore-btn");
  restoreBtn.addEventListener("click", function () {
    var row = restoreBtn.parentElement;
    var done = row.classList.toggle("done");
    restoreBtn.textContent = done ? "Restored" : "Restore";
  });

  /* Accordion: hover opens on desktop; tap or Enter opens on touch and keyboard. */
  document.querySelectorAll(".slice").forEach(function (slice) {
    function toggle() {
      document.querySelectorAll(".slice").forEach(function (s) { if (s !== slice) s.classList.remove("open"); });
      slice.classList.toggle("open");
    }
    slice.addEventListener("click", toggle);
    slice.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
  });

  /* Statement words, for the scrubbed reveal. */
  var statement = document.getElementById("statement");
  statement.innerHTML = statement.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + "</span>"; }).join(" ");

  /* Developer bars fill to their share of the largest. */
  var bars = document.querySelectorAll("#dev-bars li");
  var largest = Math.max.apply(null, Array.prototype.map.call(bars, function (li) { return +li.dataset.size; }));
  function fillBars() { bars.forEach(function (li) { li.style.setProperty("--f", (+li.dataset.size / largest).toFixed(3)); }); }

  var reclaimed = document.getElementById("reclaimed");

  if (reduceMotion || !window.gsap || !window.ScrollTrigger) {
    fillBars();
    reclaimed.textContent = "62.5 GB";
    document.querySelectorAll(".scrub .w").forEach(function (w) { w.style.opacity = 1; });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  // Smooth scrolling, driven by GSAP's ticker so ScrollTrigger stays in step.
  if (window.Lenis) {
    var lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("href");
        if (id.length > 1 && document.querySelector(id)) { e.preventDefault(); lenis.scrollTo(id, { offset: -60 }); }
      });
    });
  }

  // Hero: copy rises in, the rings sweep round.
  gsap.from(".hero .reveal-up", { y: 40, opacity: 0, duration: 1, ease: "power3.out", stagger: 0.1, delay: 0.1 });
  gsap.from(".hero-square", { scale: 0, rotation: -90, svgOrigin: "159 0", duration: 0.9, ease: "back.out(1.6)", delay: 1.1 });
  heroMap.sweep(1.6);

  // Hero parallax: the grid, the outline word and the rings move at different speeds.
  var heroScroll = { trigger: ".hero", start: "top top", end: "bottom top", scrub: true };
  gsap.to(".hero-grid", { yPercent: 18, ease: "none", scrollTrigger: heroScroll });
  gsap.to(".hero-word", { xPercent: -22, ease: "none", scrollTrigger: heroScroll });
  gsap.to(".hero-art", { yPercent: -16, rotation: 24, ease: "none", scrollTrigger: heroScroll });
  gsap.to(".hero-copy", { yPercent: 22, opacity: 0.2, ease: "none", scrollTrigger: heroScroll });

  // Marquee: an endless loop that speeds up with the scroll.
  var track = document.querySelector(".marquee-track");
  track.innerHTML += track.innerHTML;
  var loop = gsap.to(track, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
  ScrollTrigger.create({
    trigger: ".marquee", start: "top bottom", end: "bottom top",
    onUpdate: function (self) {
      var speed = 1 + Math.min(Math.abs(self.getVelocity()) / 400, 6);
      gsap.to(loop, { timeScale: self.direction < 0 ? -speed : speed, duration: 0.2, overwrite: true });
      gsap.to(loop, { timeScale: self.direction < 0 ? -1 : 1, duration: 1.2, delay: 0.25, overwrite: false });
    }
  });

  // The statement lights up word by word as it scrolls through.
  gsap.to(".scrub .w", {
    opacity: 1, ease: "none", stagger: 0.05,
    scrollTrigger: { trigger: ".statement", start: "top 75%", end: "bottom 55%", scrub: 0.6 }
  });

  // Section headings rise as they arrive.
  gsap.utils.toArray(".section-head, .privacy .h2").forEach(function (el) {
    gsap.from(el, { y: 60, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 85%" } });
  });

  // Bento cards come in one after another; the map sweeps when it's in view.
  gsap.from(".bento .card", {
    y: 50, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.08,
    scrollTrigger: { trigger: ".bento", start: "top 80%" }
  });
  ScrollTrigger.create({ trigger: ".card-map", start: "top 70%", once: true, onEnter: function () { demo.sweep(1.3); } });
  ScrollTrigger.create({ trigger: ".card-dev", start: "top 85%", once: true, onEnter: fillBars });

  // Walkthrough: the heading stays pinned while the steps scroll past it.
  var mm = gsap.matchMedia();
  mm.add("(min-width: 981px)", function () {
    ScrollTrigger.create({ trigger: ".flow", start: "top top+=90", end: "bottom bottom-=120", pin: ".flow-pin", pinSpacing: false });
  });
  gsap.to("#flow-bar", { scaleX: 1, ease: "none", scrollTrigger: { trigger: ".flow-steps", start: "top 60%", end: "bottom 60%", scrub: true } });

  // Each step's picture grows in as it arrives, then darkens and fades as it leaves.
  gsap.utils.toArray(".step-art").forEach(function (art) {
    gsap.fromTo(art, { scale: 0.8, opacity: 0.3 }, {
      scale: 1, opacity: 1, ease: "none",
      scrollTrigger: { trigger: art, start: "top 95%", end: "top 45%", scrub: true }
    });
    gsap.to(art, {
      opacity: 0.2, filter: "brightness(0.5)", ease: "none",
      scrollTrigger: { trigger: art, start: "bottom 35%", end: "bottom 0%", scrub: true }
    });
  });
  gsap.utils.toArray(".step h3, .step p").forEach(function (el) {
    gsap.from(el, { y: 30, opacity: 0, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } });
  });
  ScrollTrigger.create({ trigger: ".art-map", start: "top 75%", once: true, onEnter: function () { stepMap.sweep(1.2); } });
  gsap.from(".review-row", {
    x: 40, opacity: 0, duration: 0.7, ease: "power3.out", stagger: 0.1,
    scrollTrigger: { trigger: ".art-review", start: "top 70%" }
  });
  var counter = { v: 0 };
  ScrollTrigger.create({
    trigger: ".art-clear", start: "top 70%", once: true,
    onEnter: function () {
      gsap.to(counter, { v: 62.5, duration: 2, ease: "power2.out", onUpdate: function () { reclaimed.textContent = counter.v.toFixed(1) + " GB"; } });
    }
  });

  // Accordion slices drop in.
  gsap.from(".slice", { yPercent: 12, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.1, scrollTrigger: { trigger: ".accordion", start: "top 80%" } });

  // Privacy rows slide in from the rule.
  gsap.from(".privacy-list li", { x: 60, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.1, scrollTrigger: { trigger: ".privacy-list", start: "top 80%" } });

  // Call to action: the headline climbs out of its block, letter by letter.
  var title = document.querySelector(".cta-title");
  // Letters animate one by one, but each word stays whole when the line wraps.
  title.innerHTML = title.textContent.trim().split(" ").map(function (word) {
    return '<span class="word" style="display:inline-block;white-space:nowrap">' + word.split("").map(function (c) {
      return '<span class="ch" style="display:inline-block">' + c + "</span>";
    }).join("") + "</span>";
  }).join(" ");
  gsap.from(".cta-title .ch", {
    yPercent: 110, opacity: 0, duration: 0.9, ease: "power4.out", stagger: 0.04,
    scrollTrigger: { trigger: ".cta", start: "top 70%" }
  });
  gsap.from(".cta-side > *", { y: 30, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.1, scrollTrigger: { trigger: ".cta", start: "top 60%" } });
})();
