(() => {
  const svg = document.querySelector("svg");
  const water = document.getElementById("water");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // Each row gives an angle on the flower, release time (ms), and landing point in the SVG.
  const paths = {
    top:   [[235, 2450, 154, 515], [136, 4600, 290, 461]],
    left:  [[257, 2890,  47, 505], [200, 4200, 102, 483], [135, 5440, 123, 536]],
    right: [[ 72, 3280, 468, 516], [154, 5040, 369, 505], [107, 6120, 411, 537]],
    front: [[200, 3670, 230, 465], [119, 5780, 333, 540]]
  };
  const particles = [];
  const radians = Math.PI / 180;

  for (const flower of document.querySelectorAll(".bloom")) {
    const color = flower.firstElementChild.getAttribute("href").split("-")[0];
    for (const [angle, release, x, y] of paths[flower.dataset.flower]) {
      const petal = document.createElementNS(svg.namespaceURI, "use");
      petal.setAttribute("href", color + "-petal");
      petal.setAttribute("transform", "rotate(" + angle + ") scale(.48) translate(0 -12)");
      flower.append(petal);
      const floats = y < 480;
      const side = x < 260 ? -1 : 1;
      particles.push({ petal, angle, release, x, y, side, floats,
        duration: floats ? 2850 : 2900 + (release % 700) });
    }
    // Keep the golden centre over the bases of the departing petals.
    const centre = document.createElementNS(svg.namespaceURI, "use");
    centre.setAttribute("href", "#pollen");
    flower.append(centre);
  }

  function detach(p) {
    // Preserve the position and orientation when moving out of a rotated blossom.
    const m = svg.getCTM().inverse().multiply(p.petal.getCTM());
    p.startX = m.e - 44 * m.c;
    p.startY = m.f - 44 * m.d;
    p.rotation = Math.atan2(m.b, m.a) / radians;
    p.scale = Math.hypot(m.a, m.b);
    svg.append(p.petal);
  }

  function pose(p, x, y, rotation, width, height) {
    p.petal.setAttribute("transform",
      "translate(" + x + " " + y + ") scale(1 " + height + ") rotate(" +
      rotation + ") scale(" + width + ") translate(0 44)");
  }

  function fall(p, t) {
    const arc = Math.sin(Math.PI * t);
    const drift = Math.sin(3 * Math.PI * t);
    const travel = p.floats ? 1 - (1 - t) ** 3 : t * (2 - t);
    const x = p.startX + (p.x - p.startX) * travel +
      p.side * arc * (p.floats ? 10 * drift : 30 * drift + 12);
    const y = p.startY + (p.y - p.startY) * t * (0.65 + 0.35 * t);
    if (p.floats && y > 336 && p.petal.parentNode !== water) water.append(p.petal);
    const rotation = p.rotation + (p.side * 106 - p.rotation) * t + 54 * drift * arc;
    const depth = 1 - 0.68 * arc * Math.sin(4 * Math.PI * t) ** 2 - (p.floats ? .53 : .65) * t ** 6;
    pose(p, x, y, rotation, p.scale + ((p.floats ? .47 : .42) - p.scale) * t, depth);
  }

  function floatOnWater(p, seconds) {
    const wave = seconds * 1.8 + p.side;
    pose(p, p.x + 5 * Math.sin(wave), p.y + 1.8 * Math.sin(wave * 1.4),
      p.side * 106 + 7 * Math.sin(wave), .47, .47 + .045 * Math.sin(wave));
    if (seconds < 1.5) {
      if (!p.ripple) {
        p.ripple = document.createElementNS(svg.namespaceURI, "ellipse");
        p.ripple.setAttribute("class", "ripple");
        p.ripple.setAttribute("cx", p.x);
        p.ripple.setAttribute("cy", p.y);
        water.prepend(p.ripple);
      }
      p.ripple.setAttribute("rx", 10 + seconds * 22);
      p.ripple.setAttribute("ry", 2 + seconds * 5);
      p.ripple.setAttribute("opacity", 1 - seconds / 1.5);
    } else if (p.ripple) {
      p.ripple.remove();
      p.ripple = null;
    }
  }

  const start = performance.now();
  function frame(now) {
    if (!svg.getCTM()) return;
    for (const p of particles) {
      const elapsed = now - start - p.release;
      if (p.done || (elapsed < 0 && !reduced.matches)) continue;
      if (p.startX === undefined) detach(p);
      if (elapsed < p.duration && !reduced.matches) {
        fall(p, elapsed / p.duration);
      } else if (p.floats) {
        if (p.petal.parentNode !== water) water.append(p.petal);
        floatOnWater(p, reduced.matches ? 2 : (elapsed - p.duration) / 1000);
      } else {
        fall(p, 1);
        p.done = true;
      }
    }
    if (!reduced.matches) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  reduced.addEventListener("change", () => {
    if (!reduced.matches) requestAnimationFrame(frame);
  });
})();
