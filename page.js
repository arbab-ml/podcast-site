const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const url = (path) => encodeURI(base + path);
const seconds = (time) => time.split(":").reduce((total, part) => total * 60 + Number(part), 0);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const smooth = calm ? "auto" : "smooth";
const viewer = $("#viewer");
const stage = $(".stage", viewer);
const music = $("#music");
let musicOn = false;
let storiesInView = false;
let watched = 0; // where the full episode was closed

// The first line on the cover: a greeting for the person in the link, until the episode is published.
const name = /^[a-z-]+$/i.test(person) && person[0].toUpperCase() + person.slice(1).toLowerCase();
const hello = ep.published ? ""
  : !name ? "Private preview, not published yet"
  : ep.guest.split(" ").includes(name) ? `Hi ${name}. This is your episode.`
  : `Hi ${name}. Arbab shared this with you privately.`;

/* One guest: cover, then each part they have, then the invitation. Every part ends with a button to the next. */
const cue = (to, text) => `<button class="cue" type="button" data-to="${to}"><small>Next</small> ${text}</button>`;

const dots = (length) => `<div class="dots">${"<i></i>".repeat(length)}</div>`;
const arrows = (what) => `
      <button class="arrow prev" type="button" aria-label="Previous ${what}"></button>
      <button class="arrow next" type="button" aria-label="Next ${what}"></button>`;

// Clips: a row of cards. The next card always shows at the edge.
const clipsPart = (clips, next) => `
  <section class="part" id="clips">
    <header><h2>Short clips</h2><span class="count" aria-live="polite"></span>${arrows("clip")}</header>
    <div class="track" tabindex="0" aria-label="Short clips">${clips.map((clip) => `
      <div class="clip">
        <video poster="${url(ep.media + clip.poster)}" data-src="${url(ep.media + clip.file)}" playsinline preload="none"></video>
        <span class="meter"><i></i></span>
        <div class="words"><h3>${clip.title}</h3><p>${clip.line}</p><button class="watch" type="button">Watch</button></div>
      </div>`).join("")}</div>
    ${dots(clips.length)}
    ${cue(...next)}
  </section>`;

// Picture stories: one post at a time, swiped in place. The arrows beside the title go to another story.
const storiesPart = (stories, next) => `
  <section class="part" id="stories">
    <header><h2>Picture stories</h2><button class="sound" type="button"></button></header>
    <div class="post"></div>
    <div class="choose">
      <button class="step" type="button" aria-label="Previous story"></button>
      <p aria-live="polite"></p>
      <button class="step on" type="button" aria-label="Next story"></button>
    </div>
    ${cue(...next)}
  </section>`;
const post = (story) => `
  <div class="frame">
    <div class="track" tabindex="0" aria-label="${story.title}">${Array.from({ length: story.slides }, (_, n) => `
      <img src="${url(ep.media + story.folder)}/slide%20${n + 1}.jpg" alt="${story.title}, picture ${n + 1} of ${story.slides}">`).join("")}</div>
    <span class="count"></span>${arrows("picture")}
  </div>
  ${dots(story.slides)}`;

function show() {
  const stories = (ep.carousels || []).filter((story) => story.show !== false);
  const parts = [
    { id: "clips", name: "Short clips", items: ep.clips || [], html: clipsPart },
    { id: "stories", name: "Picture stories", items: stories, html: storiesPart },
  ].filter((part) => part.items.length);
  const after = (i) => (parts[i] ? [parts[i].id, parts[i].name] : ["guest", "Be a guest"]);

  $("#episode").innerHTML = `
    <section class="cover" id="cover">
      <img src="${url(ep.media + ep.cover)}" alt="${ep.guest} at the microphone" style="object-position: ${ep.focus || "50% 50%"}">
      <div class="words">
        ${hello ? `<p class="private">${hello}</p>` : ""}
        <h1>${ep.guest}</h1>
        <p class="label">${ep.label}</p>
        <p class="intro">${ep.intro}</p>
        <button class="watch full" type="button">Watch the full podcast <small>${ep.film.length}</small></button>
        ${ep.published ? "" : `<p class="keep">Private conversation. Please do not share it.</p>`}
      </div>
      ${cue(...after(0))}
    </section>
    ${parts.map((part, i) => part.html(part.items, after(i + 1))).join("")}`;
  $$("#episode section").forEach((section) => arrival.observe(section));
  $(".full").addEventListener("click", openFilm);
  if ($("#clips")) setUpClips($("#clips"));
  if ($("#stories")) setUpStories($("#stories"), stories);
  $$("[data-to]").forEach((button) => button.addEventListener("click", () => goTo(button.dataset.to)));
}
const goTo = (id) => document.getElementById(id).scrollIntoView({ behavior: smooth });

const arrival = new IntersectionObserver((entries) => entries.forEach((entry) => {
  if (entry.isIntersecting) entry.target.classList.add("seen");
  else $$(".playing video", entry.target).forEach((video) => video.pause());
  if (entry.target.id === "stories") { storiesInView = entry.isIntersecting; setMusic(); }
}), { threshold: 0.25 });

/* Swiping: for the row of clips, and for the pictures of one story */
function swiper(root, onRest) {
  const track = $(".track", root);
  const items = [...track.children];
  const spot = (item) => item.offsetLeft - items[0].offsetLeft;
  let place = 0;
  let rest;
  const go = (step) => track.scrollTo({ left: spot(items[Math.max(0, Math.min(place + step, items.length - 1))]), behavior: smooth });
  const update = () => {
    const left = track.scrollLeft;
    const end = left >= track.scrollWidth - track.clientWidth - 2;
    const several = items[0].offsetWidth * 2 < track.clientWidth; // a computer shows several clips at once
    const nearest = items.reduce((best, item, i) => (Math.abs(spot(item) - left) < Math.abs(spot(items[best]) - left) ? i : best), 0);
    const now = end && !several ? items.length - 1 : nearest;
    $(".count", root).textContent = several ? items.length : `${now + 1} of ${items.length}`;
    $$(".dots i", root).forEach((dot, i) => dot.classList.toggle("on", i === now));
    $(".prev", root).disabled = left < 2;
    $(".next", root).disabled = end;
    place = now;
  };
  track.onscroll = () => { update(); clearTimeout(rest); rest = setTimeout(() => onRest?.(items[place]), 150); };
  new ResizeObserver(update).observe(track);
  $(".prev", root).onclick = () => go(-1);
  $(".next", root).onclick = () => go(1);
  root.onkeydown = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step) { event.preventDefault(); go(step); }
  };
}

function setUpClips(root) {
  const track = $(".track", root);
  swiper(root, (item) => {
    const playing = $(".playing", root);
    if (!playing || playing === item) return;
    const middle = playing.getBoundingClientRect().left + playing.offsetWidth / 2;
    if (middle > 0 && middle < track.clientWidth) return; // still in view
    stop(playing);
    play(item); // the person was watching, so the next clip goes on
  });
  $$(".clip", root).forEach((item) => {
    const video = $("video", item);
    item.addEventListener("click", () => (video.paused ? play(item) : video.pause()));
    video.addEventListener("pause", () => { if (item.classList.contains("playing")) $(".watch", item).textContent = "Continue"; item.classList.add("paused"); });
    video.addEventListener("playing", () => item.classList.remove("paused"));
    video.addEventListener("ended", () => stop(item));
    video.addEventListener("timeupdate", () => { $(".meter i", item).style.width = `${(video.currentTime / video.duration || 0) * 100}%`; });
  });
}

function setUpStories(root, stories) {
  const steps = $$(".step", root);
  let now = 0;
  const open = (i) => {
    now = i;
    $(".post", root).innerHTML = post(stories[i]);
    $(".choose p", root).innerHTML = `<b>${stories[i].title}</b> <small>Story ${i + 1} of ${stories.length}</small>`;
    steps[0].disabled = i === 0;
    steps[1].disabled = i === stories.length - 1;
    swiper($(".post", root));
  };
  steps[0].addEventListener("click", () => open(now - 1));
  steps[1].addEventListener("click", () => open(now + 1));
  $(".sound", root).addEventListener("click", () => { musicOn = !musicOn; setMusic(); });
  open(0);
  setMusic();
}
// A browser allows sound only after a tap, so the music starts with its button. It stops when the stories leave the screen.
function setMusic() {
  const button = $("#stories .sound");
  if (!button) return;
  button.textContent = musicOn ? "Music on" : "Play music";
  button.setAttribute("aria-pressed", musicOn);
  if (musicOn && storiesInView && !viewer.open) music.play().catch(() => {});
  else music.pause();
}

/* A clip loads only when it is watched, and lets go of its download when it is left. Otherwise later clips cannot load. */
function play(item) {
  $$(".playing").forEach((other) => { if (other !== item) stop(other); });
  const video = $("video", item);
  if (!video.hasAttribute("src")) video.src = video.dataset.src;
  item.classList.add("playing");
  item.classList.remove("paused");
  video.play().catch((error) => { if (error.name === "NotAllowedError") stop(item); }); // back to the Watch button
}
function stop(item) {
  const video = $("video", item);
  item.classList.remove("playing", "paused");
  $(".watch", item).textContent = "Watch";
  video.pause();
  video.removeAttribute("src");
  video.load();
}

/* The full podcast, full screen */
function openFilm() {
  const { film } = ep;
  $$(".playing").forEach(stop);
  $(".bar span", viewer).textContent = ep.guest;
  stage.innerHTML = `
    <video controls autoplay playsinline crossorigin="anonymous" src="${url(ep.media + film.file)}" poster="${url(ep.media + ep.cover)}">
      <track kind="captions" srclang="en" label="English" src="${url(ep.media + film.captions)}">
    </video>
    <div class="chapters">
      <div class="segments"></div>
      <div class="now"><button class="step" type="button" aria-label="Previous chapter"></button><p aria-live="polite"></p><button class="step on" type="button" aria-label="Next chapter"></button></div>
    </div>`;
  viewer.showModal();
  setMusic();
  const video = $("video", stage);
  if (watched) video.currentTime = watched;
  video.addEventListener("loadedmetadata", () => setUpChapters(video, film.chapters || []), { once: true });
}
// One bar under the video, one piece per chapter. Only the chapter that plays stands out, with its name below.
function setUpChapters(video, chapters) {
  const starts = chapters.map(([time]) => seconds(time));
  const bar = $(".segments", stage);
  const name = $(".now p", stage);
  const steps = $$(".step", stage);
  let now = -1;
  const label = (i) => { name.innerHTML = `<b>${chapters[i][0]}</b> ${chapters[i][1]}`; };
  const jump = (i) => { video.currentTime = starts[i]; video.play(); };
  const update = () => {
    const i = Math.max(0, starts.findLastIndex((start) => start <= video.currentTime + 0.1));
    if (i === now) return;
    now = i;
    [...bar.children].forEach((piece, n) => piece.classList.toggle("on", n === i));
    steps[0].disabled = i === 0;
    steps[1].disabled = i === starts.length - 1;
    label(i);
  };
  if (!starts.length) return $(".chapters", stage).remove();
  bar.innerHTML = chapters.map(([time, text], i) => `<button type="button" aria-label="${time} ${text}" style="flex-grow: ${(starts[i + 1] ?? video.duration) - starts[i]}"></button>`).join("");
  [...bar.children].forEach((piece, i) => {
    piece.addEventListener("click", () => jump(i));
    piece.addEventListener("mouseenter", () => label(i));
    piece.addEventListener("mouseleave", () => label(now));
  });
  steps[0].addEventListener("click", () => jump(now - 1));
  steps[1].addEventListener("click", () => jump(now + 1));
  video.addEventListener("timeupdate", update);
  update();
}
$(".close", viewer).addEventListener("click", () => viewer.close());
viewer.addEventListener("close", () => {
  const video = $("video", stage);
  watched = video.currentTime;
  video.removeAttribute("src");
  video.load();
  stage.innerHTML = "";
  setMusic();
});

/* Start */
$(".ask").addEventListener("click", () => goTo("guest"));
arrival.observe($("#guest"));
show();
